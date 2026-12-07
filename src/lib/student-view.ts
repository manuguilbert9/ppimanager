import type { DocumentData } from 'firebase/firestore';
import type { Student, Classe } from '@/types';
import { groupBy, orderBy } from 'lodash';

export function studentView(id: string, data: DocumentData, classe?: Classe | null): Student {
    const lastUpdateDate = data.lastUpdate?.toDate ? data.lastUpdate.toDate() : new Date();
    const avatarUrl = typeof data.avatarUrl === 'string' ? data.avatarUrl.trim() : '';

    return {
        id,
        ...(data.ulis2018 ? { ulis2018: data.ulis2018 } : {}),
        ...(data.ulisRevisionOrigins ? { ulisRevisionOrigins: data.ulisRevisionOrigins } : {}),
        ...(data.ulisPriorityDomains ? { ulisPriorityDomains: data.ulisPriorityDomains } : {}),
        ...(data.ulisPriorityCriteria ? { ulisPriorityCriteria: data.ulisPriorityCriteria } : {}),
        ...(data.ulisReadingPriorities ? { ulisReadingPriorities: data.ulisReadingPriorities } : {}),
        ...(data.ulisDiagnosticPreparations ? { ulisDiagnosticPreparations: data.ulisDiagnosticPreparations } : {}),
        ...(data.ulisPriorityFollowUps ? { ulisPriorityFollowUps: data.ulisPriorityFollowUps } : {}),
        firstName: data.firstName,
        lastName: data.lastName,
        birthDate: data.birthDate,
        sex: data.sex,
        school: data.school,
        level: data.level,
        mdphNotificationTitle: data.mdphNotificationTitle,
        mdphNotificationExpiration: data.mdphNotificationExpiration,
        familyContacts: data.familyContacts || [],
        classId: data.classId,
        className: classe?.name ?? data.className ?? 'N/A',
        teacherName: classe?.teacherName ?? data.teacherName ?? 'N/A',
        lastUpdate: lastUpdateDate.toLocaleDateString('fr-FR'),
        lastUpdateTimestamp: lastUpdateDate.getTime(),
        ppiStatus: data.ppiStatus || 'draft',
        avatarUrl: /^https?:\/\/(?:www\.)?placehold\.co(?:[/:?#]|$)/i.test(avatarUrl) ? '' : avatarUrl,
        globalProfile: data.globalProfile || {},
        strengths: data.strengths || {},
        difficulties: data.difficulties || {},
        needs: data.needs || {},
        objectives: data.objectives || [],
        notes: data.notes || '',
        troubleIds: data.troubleIds || [],
        academicLevels: data.academicLevels || [],
        observations: data.observations || {},
        priorityNeeds: data.priorityNeeds || [],
        evaluationPlan: data.evaluationPlan || {},
        reviews: data.reviews || [],
    };
}

export function uniqueStudents(allStudents: Student[]): Student[] {
    const groupedStudents = groupBy(allStudents, s => `${s.firstName}-${s.lastName}-${s.birthDate || ''}`);
    const uniqueStudents: Student[] = [];

    for (const key in groupedStudents) {
        const studentGroup = groupedStudents[key];
        if (studentGroup && studentGroup.length > 0) {
            let studentToShow = studentGroup.find(s => s.ppiStatus !== 'archived');
            if (!studentToShow) {
                studentToShow = orderBy(studentGroup, ['lastUpdateTimestamp'], ['desc'])[0];
            }
            if (studentToShow) {
                uniqueStudents.push(studentToShow);
            }
        }
    }

    return orderBy(uniqueStudents, ['lastName', 'firstName'], ['asc']);
}
