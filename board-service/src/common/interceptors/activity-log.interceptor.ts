import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
  Optional,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { randomUUID } from 'crypto';
import { Observable, tap } from 'rxjs';
import { ProjectAccessRequest, ProjectRole } from '../access/project-access.types';
import { WorkspaceClient } from '../clients/workspace.client';
import {
  ACTIVITY_LOG_KEY,
  ActivityLogContext,
  ActivityLogDefinition,
} from '../decorators/log-activity.decorator';
import { ActivityEventPayload } from '../interfaces/activity-event.interface';
import { ActivityPublisherService } from '../services/activity-publisher.service';
import { BoardRealtimeGateway } from '../../modules/realtime/board-realtime.gateway';

@Injectable()
export class ActivityLogInterceptor implements NestInterceptor {
  private readonly logger = new Logger(ActivityLogInterceptor.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly publisher: ActivityPublisherService,
    @Optional() private readonly realtime?: BoardRealtimeGateway,
    @Optional() private readonly workspace?: WorkspaceClient,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const definition = this.reflector.get<
      ActivityLogDefinition<unknown> | undefined
    >(ACTIVITY_LOG_KEY, context.getHandler());
    const request = context.switchToHttp().getRequest<
      Request & ProjectAccessRequest
    >();
    const isWriteRequest = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(
      (request.method || '').toUpperCase(),
    );

    if (!definition && !isWriteRequest) {
      return next.handle();
    }

    return next.handle().pipe(
      tap((response: unknown) => {
        if (definition) {
          const event = this.buildEvent(definition, request, response);
          if (event) {
            void this.publishWithOwnerNotifications(definition, request, response, event);
            this.realtime?.emitBoardChanged(event.projectId, {
              eventId: event.eventId,
              projectId: event.projectId,
              actorId: event.actorId,
              actorName: event.actorName,
              action: event.action,
              entityType: event.entityType,
              entityId: event.entityId,
              summary: event.summary,
              occurredAt: event.occurredAt,
            });
            return;
          }
        }
        const projectId = request.params?.projectId;
        const access = request.projectAccess;
        if (isWriteRequest && projectId && access) {
          this.realtime?.emitBoardChanged(projectId, {
            eventId: randomUUID(),
            projectId,
            actorId: access.userId,
            actorName: access.userName,
            action: 'BOARD_UPDATED',
            entityType: 'PROJECT',
            entityId: projectId,
            summary: 'Cập nhật bảng công việc',
            occurredAt: new Date().toISOString(),
          });
        }
      }),
    );
  }

  private async publishWithOwnerNotifications(
    definition: ActivityLogDefinition<unknown>,
    request: Request & ProjectAccessRequest,
    response: unknown,
    event: ActivityEventPayload,
  ): Promise<void> {
    let enriched = event;
    const authorization = request.headers.authorization;
    if (
      !event.notification &&
      definition.notifyOwners &&
      this.workspace &&
      authorization &&
      request.projectAccess
    ) {
      try {
        const ownerSpec = definition.notifyOwners({
          params: request.params,
          actorId: request.projectAccess.userId,
          response,
        });
        if (ownerSpec) {
          const members = await this.workspace.getProjectMembers(
            event.projectId,
            authorization,
          );
          const ownerIds = Array.from(
            new Set(
              members
                .filter(
                  (m) =>
                    m.role === ProjectRole.OWNER &&
                    m.userId &&
                    m.userId !== event.actorId,
                )
                .map((m) => m.userId),
            ),
          );
          if (ownerIds.length > 0) {
            enriched = {
              ...event,
              notification: {
                ...ownerSpec,
                recipientIds: ownerIds,
              },
            };
          }
        }
      } catch (error: unknown) {
        this.logger.warn(
          `Could not resolve project owners for notification ${event.action}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }
    await this.publisher.publish(enriched);
  }

  buildEvent(
    definition: ActivityLogDefinition<unknown>,
    request: Request & ProjectAccessRequest,
    response: unknown,
  ): ActivityEventPayload | null {
    const access = request.projectAccess;
    const projectId = request.params.projectId;
    if (!access || !projectId) {
      return null;
    }

    const logContext: ActivityLogContext<unknown> = {
      params: request.params,
      actorId: access.userId,
      response,
    };
    try {
      const notification = definition.notify?.(logContext) ?? null;
      const recipients = notification
        ? notification.recipientIds.filter(
            (recipientId) => recipientId && recipientId !== access.userId,
          )
        : [];
      return {
        eventId: randomUUID(),
        source: 'WORK',
        projectId,
        actorId: access.userId,
        actorName: access.userName,
        action: definition.action,
        entityType: definition.entityType,
        entityId: definition.entityId(logContext),
        summary: definition.summary(logContext),
        metadata: definition.metadata?.(logContext) ?? {},
        occurredAt: new Date().toISOString(),
        ...(notification && recipients.length > 0
          ? { notification: { ...notification, recipientIds: recipients } }
          : {}),
      };
    } catch (error: unknown) {
      this.logger.warn(
        `Activity ${definition.action} was not recorded: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return null;
    }
  }
}
