import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Collection, Document, Filter, ObjectId } from 'mongodb';
import { Connection } from 'mongoose';

interface ProjectResourceRecord extends Document {
  _id: string | ObjectId;
  projectId?: string | ObjectId;
  status?: string;
  completedAt?: Date | null;
  approvedAt?: Date | null;
  deletedAt?: Date | null;
  acceptance?: { status?: unknown; [field: string]: unknown } | null;
}

export interface ProjectTaskReference {
  status: string | null;
  completedAt: Date | null;
  approvedAt: Date | null;
}

@Injectable()
export class ProjectResourceService {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  async assertRequirementInProject(
    projectId: string,
    requirementId: string,
  ): Promise<void> {
    const requirement = await this.findInProject(
      'requirements',
      projectId,
      requirementId,
    );
    // Yêu cầu đã xóa mềm (deletedAt) coi như không còn trong dự án.
    if (!requirement || requirement.deletedAt) {
      throw new NotFoundException(
        'Requirement was not found in this project',
      );
    }
  }

  async isRequirementAccepted(
    projectId: string,
    requirementId: string,
  ): Promise<boolean> {
    const requirement = await this.findInProject(
      'requirements',
      projectId,
      requirementId,
    );
    return (
      typeof requirement?.acceptance?.status === 'string' &&
      requirement.acceptance.status.toUpperCase() === 'ACCEPTED'
    );
  }

  async getTaskInProject(
    projectId: string,
    taskId: string,
  ): Promise<ProjectTaskReference> {
    const task = await this.findInProject('tasks', projectId, taskId);
    if (!task) {
      throw new NotFoundException('Task was not found in this project');
    }
    return {
      status: typeof task.status === 'string' ? task.status : null,
      completedAt: task.completedAt ?? null,
      approvedAt: task.approvedAt ?? null,
    };
  }

  async acceptRequirement(
    projectId: string,
    requirementId: string,
    acceptedBy: string,
    comment: string,
  ): Promise<void> {
    const collection = this.collection('requirements');
    const filter: Filter<ProjectResourceRecord> = {
      _id: this.idFilter(requirementId),
      projectId: this.idFilter(projectId),
      deletedAt: null,
    };
    const result = await collection.updateOne(filter, {
      $set: {
        acceptance: {
          status: 'ACCEPTED',
          comment,
          acceptedBy,
          acceptedAt: new Date(),
        },
        updatedAt: new Date(),
      },
    });

    if (result.matchedCount === 0) {
      throw new NotFoundException(
        'Requirement was not found in this project',
      );
    }
  }

  private async findInProject(
    collectionName: 'requirements' | 'tasks',
    projectId: string,
    resourceId: string,
  ): Promise<ProjectResourceRecord | null> {
    const filter: Filter<ProjectResourceRecord> = {
      _id: this.idFilter(resourceId),
      projectId: this.idFilter(projectId),
    };
    return this.collection(collectionName).findOne(filter);
  }

  private collection(
    name: 'requirements' | 'tasks',
  ): Collection<ProjectResourceRecord> {
    return this.connection.collection<ProjectResourceRecord>(name);
  }

  private idFilter(value: string): { $in: Array<string | ObjectId> } {
    const values: Array<string | ObjectId> = [value];
    if (ObjectId.isValid(value)) {
      values.push(new ObjectId(value));
    }
    return { $in: values };
  }
}
