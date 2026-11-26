import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Document, Filter, ObjectId } from 'mongodb';
import { Connection } from 'mongoose';
import { NotificationTargetType } from '../../../common/interfaces/activity-event.interface';
import { idFilter, idToString } from '../../../common/utils/id-filter';

interface WorkObjectRecord extends Document {
  _id: string | ObjectId;
  projectId?: string | ObjectId;
  title?: string;
  taskId?: string | null;
  deletedAt?: Date | null;
}

export interface WorkObjectReference {
  type: NotificationTargetType;
  id: string;
  projectId: string;
  title: string | null;
  taskId: string | null;
}

const COLLECTIONS: Readonly<Record<NotificationTargetType, string>> = {
  TASK: 'tasks',
  TASK_RESULT: 'task_results',
  REQUIREMENT: 'requirements',
  EVIDENCE: 'evidences',
  DOCUMENT: 'documents',
};

export function isNotificationTargetType(
  value: string,
): value is NotificationTargetType {
  return Object.prototype.hasOwnProperty.call(COLLECTIONS, value);
}

@Injectable()
export class ObjectLookupService {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  async find(
    projectId: string,
    type: NotificationTargetType,
    objectId: string,
  ): Promise<WorkObjectReference> {
    const filter: Filter<WorkObjectRecord> = {
      _id: idFilter(objectId),
      projectId: idFilter(projectId),
    };
    const record = await this.connection
      .collection<WorkObjectRecord>(COLLECTIONS[type])
      .findOne(filter);
    if (!record || record.deletedAt) {
      throw new NotFoundException('The object no longer exists');
    }
    return {
      type,
      id: idToString(record._id),
      projectId,
      title: typeof record.title === 'string' ? record.title : null,
      taskId: typeof record.taskId === 'string' ? record.taskId : null,
    };
  }
}
