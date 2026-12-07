
'use client';

import { FirebaseError } from 'firebase/app';
import { collection, getDocs, serverTimestamp, doc, getDoc, deleteDoc, deleteField, updateDoc, writeBatch, query, where, runTransaction } from 'firebase/firestore';
import { auth, db } from './firebase';
import { isUndefined, omitBy } from 'lodash';
import { isUlisCellKey, isUlisDiagnosticDomain, isUlisLegacyKey, prepareUlisChanges,
    ulisPriorityDomain, ulisPriorityCriterion, type UlisPriorityAssignment } from './ulis-template';
import type { Student, ImportedStudent, Classe } from '@/types';
import { addClasse, getClasses } from './classes-repository';
import { prepareUlisRevision, type PrepareUlisRevision } from './ulis-revision';
import { studentView, uniqueStudents } from './student-view';
import { diagnosticCriterionIds, isPriorityCriterion, priorityCriterionDomain, type DiagnosticCriterionId } from './ppi-diagnostic-criteria';
import { diagnosticPreparationSchema, readDiagnosticPreparation, sameDiagnosticPreparation, type DiagnosticPreparation } from './diagnostic-observation-preparation';
import { followUpKeys, followUpObservationLabel, followUpSource, priorityFollowUpSchema, sameFollowUpSource, samePriorityFollowUp, type PriorityFollowUp } from './priority-follow-up';

export async function getAllStudentDocs(userId: string, knownClasses?: Classe[]): Promise<Student[]> {
    const [snapshot, classes] = await Promise.all([
        getDocs(query(collection(db, 'students'), where('userId', '==', userId))),
        knownClasses ?? getClasses(userId),
    ]);
    const byId = new Map(classes.map(c => [c.id, c]));
    return snapshot.docs.map(d => studentView(d.id, d.data(), byId.get(d.get('classId'))));
}

export async function getStudents(userId: string, classes?: Classe[]): Promise<Student[]> {
    return uniqueStudents(await getAllStudentDocs(userId, classes));
}

export async function getStudent(id: string, knownClasses?: Classe[]): Promise<Student | null> {
    const user = auth.currentUser;
    if (!user) throw new Error('Session expirée.');
    const snap = await getDoc(doc(db, 'students', id));
    if (!snap.exists() || snap.get('userId') !== user.uid) return null;
    const classes = knownClasses ?? await getClasses(user.uid);
    return studentView(snap.id, snap.data(), classes.find(c => c.id === snap.get('classId')));
}

export class StudentClassUnavailable extends Error {
    constructor() {
        super('La classe choisie n’est plus disponible pour ce compte.');
        this.name = 'StudentClassUnavailable';
    }
}

export async function addStudent(student: Omit<Student, 'id' | 'className' | 'teacherName' | 'lastUpdate' | 'ppiStatus' | 'avatarUrl' | 'globalProfile' | 'strengths' | 'difficulties' | 'needs' | 'objectives' | 'lastUpdateTimestamp' | 'notes'> & { ppiStatus?: Student['ppiStatus'] }, userId: string) {
    // Les contrôles facultatifs non remplis arrivent avec la valeur undefined.
    const ref = doc(collection(db, 'students'));
    const classRef = doc(db, 'classes', student.classId);
    const data = {
        ...omitBy(student, isUndefined),
        familyContacts: student.familyContacts.map(contact => omitBy(contact, isUndefined)),
        userId,
        ppiStatus: student.ppiStatus || 'to_create',
        lastUpdate: serverTimestamp(),
        globalProfile: {},
        strengths: {},
        difficulties: {},
        needs: {},
        objectives: [],
        notes: '',
    };
    await runTransaction(db, async transaction => {
        const selected = await transaction.get(classRef).catch((error: unknown) => {
            if (error instanceof FirebaseError && error.code === 'permission-denied') throw new StudentClassUnavailable();
            throw error;
        });
        if (!selected.exists() || selected.get('userId') !== userId) throw new StudentClassUnavailable();
        transaction.set(ref, data);
    });
    return ref.id;
}

export async function updateStudent(id: string, student: Partial<Student>) {
    try {
        const studentRef = doc(db, 'students', id);
        const { className, teacherName, lastUpdateTimestamp, ulis2018, ulisRevisionOrigins, ulisPriorityDomains, ulisDiagnosticPreparations, ...dataToUpdate } = student;

        await updateDoc(studentRef, {
            ...dataToUpdate,
            lastUpdate: serverTimestamp()
        });

    } catch (error) {
        console.error("Error updating document: ", error);
        throw new Error('Failed to update student');
    }
}

export async function saveDiagnosticPreparation(id: string, criterion: DiagnosticCriterionId,
    preparation: DiagnosticPreparation | null, expected?: DiagnosticPreparation) {
    if (!diagnosticCriterionIds.includes(criterion)) throw new Error('Critère diagnostique invalide.');
    const prepared = preparation && diagnosticPreparationSchema.parse(preparation);
    const ref = doc(db, 'students', id);
    const field = 'ulisDiagnosticPreparations.' + criterion;
    await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(ref);
        if (!snapshot.exists()) throw new Error('Fiche élève introuvable.');
        if (!sameDiagnosticPreparation(readDiagnosticPreparation(snapshot.get(field)), expected)) {
            const conflict = new Error('Cette préparation a changé dans une autre session. Actualisez le PPI avant de continuer.');
            conflict.name = 'DiagnosticPreparationChanged';
            throw conflict;
        }
        transaction.update(ref, { [field]: prepared ?? deleteField() });
    });
    return prepared;
}

export async function savePriorityFollowUp(id: string, line: string, preparation: PriorityFollowUp | null, expected?: PriorityFollowUp) {
    const keys = followUpKeys(line);
    if (!keys) throw new Error('Cette priorité n’est pas disponible.');
    const prepared = preparation && priorityFollowUpSchema.parse(preparation);
    const ref = doc(db, 'students', id);
    const field = 'ulisPriorityFollowUps.' + line;
    await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(ref);
        if (!snapshot.exists()) throw new Error('Fiche élève introuvable.');
        if (!samePriorityFollowUp(priorityFollowUpSchema.safeParse(snapshot.get(field)).data, expected)) {
            const conflict = new Error('Cette préparation a changé dans une autre session. Actualisez le PPI avant de continuer.');
            conflict.name = 'PriorityFollowUpChanged';
            throw conflict;
        }
        if (prepared && (['review', 'objective', 'assessment'] as const).some(entry =>
            (snapshot.get('ulis2018.' + keys[entry]) ?? '') !== prepared.source[entry])) {
            const conflict = new Error('Le bilan, la compétence ou l’évaluation a changé. Actualisez le PPI avant de préparer la suite.');
            conflict.name = 'PriorityFollowUpChanged';
            throw conflict;
        }
        transaction.update(ref, { [field]: prepared ?? deleteField() });
    });
    return prepared;
}

export async function recordPriorityFollowUp(id: string, line: string, observation: string, expected: PriorityFollowUp) {
    const keys = followUpKeys(line);
    const text = observation.trim();
    if (!keys || !text || text.length > 30000) throw new Error('Vérifiez le texte de l’observation.');
    const ref = doc(db, 'students', id);
    const field = 'ulisPriorityFollowUps.' + line;
    return runTransaction(db, async transaction => {
        const snapshot = await transaction.get(ref);
        if (!snapshot.exists()) throw new Error('Fiche élève introuvable.');
        const current = priorityFollowUpSchema.safeParse(snapshot.get(field)).data;
        const source = followUpSource({ ulis2018: snapshot.get('ulis2018') }, line);
        if (!source || !sameFollowUpSource(source, expected.source) || !samePriorityFollowUp(current, expected)) {
            const conflict = new Error('Le bilan ou la préparation a changé. Actualisez le PPI et relisez les repères avant de valider.');
            conflict.name = 'PriorityFollowUpChanged';
            throw conflict;
        }
        const review = [source.review, followUpObservationLabel + '\n' + text].join('\n\n');
        transaction.update(ref, { ['ulis2018.' + keys.review]: review, [field]: deleteField(), lastUpdate: serverTimestamp() });
        return { key: keys.review, review };
    });
}

/** Écriture par champ pour préserver les autres cellules et les données historiques. */
export async function updateUlisCells(id: string, changes: Record<string, string>, onlyEmpty = false,
    priority?: UlisPriorityAssignment, expected?: Record<string, string>) {
    const prepared = prepareUlisChanges(changes);
    const patch: Record<string, string> = {};
    for (const [key, value] of Object.entries(prepared)) {
        if (!isUlisCellKey(key) || typeof value !== 'string') {
            throw new Error('Cellule ULIS invalide.');
        }
        const legacy = isUlisLegacyKey(key);
        if ((key === 'firstName' || key === 'lastName') && !value.trim()) {
            throw new Error('Le nom et le prénom sont requis.');
        }
        patch[legacy ? key : `ulis2018.${key}`] = value;
    }
    if (!Object.keys(patch).length) return prepared;
    const ref = doc(db, 'students', id);
    const update: Record<string, string | ReturnType<typeof serverTimestamp>> = { ...patch, lastUpdate: serverTimestamp() };
    if (priority) {
        if (!/^revision[1-9]\d*_plan_[1-3]_1$/.test(priority.lineKey) || !isUlisCellKey(priority.lineKey)
            || !isUlisDiagnosticDomain(priority.domain)) throw new Error('Domaine ou ligne de priorité invalide.');
        update['ulisPriorityDomains.' + priority.lineKey] = priority.domain;
        if (priority.priorityCriterion !== undefined) {
            if (!isPriorityCriterion(priority.priorityCriterion) || priorityCriterionDomain(priority.priorityCriterion) !== priority.domain) {
                throw new Error('Critère de priorité invalide.');
            }
            update['ulisPriorityCriteria.' + priority.lineKey] = priority.priorityCriterion;
        }
    }
    if (!onlyEmpty && !priority && !expected) {
        await updateDoc(ref, update);
        return prepared;
    }
    await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(ref);
        if (!snapshot.exists()) throw new Error('Fiche élève introuvable.');
        const transactionUpdate = { ...update };
        if (priority) {
            const existing = ulisPriorityDomain({
                ulisPriorityDomains: snapshot.get('ulisPriorityDomains'), ulisRevisionOrigins: snapshot.get('ulisRevisionOrigins'),
            }, priority.lineKey);
            if (existing !== priority.expectedDomain && existing !== priority.domain) {
                const conflict = new Error('Le domaine de cette priorité a changé dans une autre session. Actualisez le PPI avant de continuer.');
                conflict.name = 'UlisPriorityChanged';
                throw conflict;
            }
            const existingCriterion = ulisPriorityCriterion({
                ulisPriorityCriteria: snapshot.get('ulisPriorityCriteria'),
                ulisReadingPriorities: snapshot.get('ulisReadingPriorities'),
            }, priority.lineKey, existing);
            if (priority.priorityCriterion && existing === priority.domain && existingCriterion && priority.priorityCriterion !== existingCriterion) {
                const conflict = new Error('Le critère retenu a changé dans une autre session. Actualisez le PPI avant de continuer.');
                conflict.name = 'UlisPriorityChanged';
                throw conflict;
            }
            const criterionField = 'ulisPriorityCriteria.' + priority.lineKey;
            const previousField = 'ulisReadingPriorities.' + priority.lineKey;
            if (!priority.priorityCriterion && existing !== priority.domain && snapshot.get(criterionField)) {
                transactionUpdate[criterionField] = deleteField();
            }
            if ((priority.priorityCriterion || existing !== priority.domain) && snapshot.get(previousField)) {
                transactionUpdate[previousField] = deleteField();
            }
        }
        if (onlyEmpty && Object.keys(patch).some(key => {
            const previous = snapshot.get(key);
            return previous != null && (typeof previous !== 'string' || !!previous.trim());
        })) {
            const conflict = new Error('Une rubrique a été remplie dans une autre session. Actualisez la fiche avant de réessayer.');
            conflict.name = 'UlisCellAlreadyFilled';
            throw conflict;
        }
        if (expected && Object.entries(expected).some(([key, value]) => (snapshot.get('ulis2018.' + key) ?? '') !== value)) {
            const conflict = new Error('Une rubrique utilisée pour cette réponse a changé dans une autre session. Actualisez le PPI avant de continuer.');
            conflict.name = 'UlisCellChanged';
            throw conflict;
        }
        transaction.update(ref, transactionUpdate);
    });
    return prepared;
}

export async function createUlisRevision(id: string, input: PrepareUlisRevision) {
    const ref = doc(db, 'students', id);
    return runTransaction(db, async transaction => {
        const snapshot = await transaction.get(ref);
        if (!snapshot.exists()) throw new Error('Fiche élève introuvable.');
        const revision = prepareUlisRevision(snapshot.get('ulis2018') ?? {}, input);
        transaction.update(ref, {
            ...Object.fromEntries(Object.entries(revision.cells).map(([key, value]) => ['ulis2018.' + key, value])),
            ['ulisRevisionOrigins.' + revision.key]: revision.origin,
            lastUpdate: serverTimestamp(),
        });
        return revision;
    });
}

export async function deleteStudent(id: string) {
    try {
        await deleteDoc(doc(db, "students", id));
    } catch (error) {
        console.error("Error deleting document: ", error);
        throw new Error('Failed to delete student');
    }
}

export async function duplicatePpi(studentId: string, userId: string) {
    const student = await getStudent(studentId);
    if (!student) {
        throw new Error("Student not found");
    }

    const newStudentData = { ...student };
    delete (newStudentData as Partial<Student>).id;

    newStudentData.objectives = (newStudentData.objectives || []).map(obj => ({
        ...obj,
        validationDate: '',
    }));

    newStudentData.ppiStatus = 'draft';
    newStudentData.lastUpdate = new Date().toLocaleDateString('fr-FR');

    try {
        const batch = writeBatch(db);

        const oldStudentRef = doc(db, 'students', studentId);
        batch.update(oldStudentRef, { ppiStatus: 'archived' });

        const newStudentRef = doc(collection(db, 'students'));
        const { id, lastUpdateTimestamp, ...dataToSet } = newStudentData;
        batch.set(newStudentRef, {
            ...dataToSet,
            userId,
            lastUpdate: serverTimestamp(),
        });

        await batch.commit();
    } catch (error) {
        console.error("Error duplicating PPI: ", error);
        throw new Error('Failed to duplicate PPI');
    }
}

const normalizeClassName = (name: string) => {
    return name.toLowerCase().replace(/ue\s/g, '').trim();
}

export async function importStudents(students: ImportedStudent[], userId: string): Promise<{ added: number, skipped: number }> {
    const existingStudents = await getStudents(userId);
    const existingClasses = await getClasses(userId);

    const existingStudentKeys = new Set(existingStudents.map(s => `${s.firstName.toLowerCase()}-${s.lastName.toLowerCase()}-${s.birthDate || ''}`));
    const classMap = new Map<string, Classe>();
    existingClasses.forEach(c => classMap.set(normalizeClassName(c.name), c));

    let added = 0;
    let skipped = 0;

    const batch = writeBatch(db);

    for (const student of students) {
        const studentKey = `${student.firstName.toLowerCase()}-${student.lastName.toLowerCase()}-${student.birthDate || ''}`;
        if (existingStudentKeys.has(studentKey)) {
            skipped++;
            continue;
        }

        let studentClass: Classe | undefined;
        const normalizedClassName = normalizeClassName(student.className);

        if (classMap.has(normalizedClassName)) {
            studentClass = classMap.get(normalizedClassName);
        } else {
            try {
                const newClass = await addClasse({ name: student.className, teacherName: 'N/A' }, userId);
                classMap.set(normalizedClassName, newClass);
                studentClass = newClass;
            } catch (error) {
                console.error(`Failed to create class ${student.className}`, error);
                continue;
            }
        }

        if (!studentClass) {
            skipped++;
            continue;
        }

        const newStudentDocRef = doc(collection(db, 'students'));
        batch.set(newStudentDocRef, {
            firstName: student.firstName,
            lastName: student.lastName,
            birthDate: student.birthDate || '',
            classId: studentClass.id,
            userId,
            ppiStatus: 'to_create',
            lastUpdate: serverTimestamp(),
            familyContacts: [],
        });

        added++;
        existingStudentKeys.add(studentKey);
    }

    await batch.commit();

    return { added, skipped };
}
