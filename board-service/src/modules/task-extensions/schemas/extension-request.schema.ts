import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export enum ExtensionStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  CANCELLED = 'CANCELLED',
}

export enum ExtensionDecision {
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export type ExtensionRequestDocument = HydratedDocument<ExtensionRequestEntity>;

/** Yêu cầu gia hạn task (mục 45). Hạn chỉ đổi khi Owner duyệt; lịch sử hạn lưu ở task.dueDateHistory. */
@Schema({ collection: 'task_extension_requests', timestamps: true })
export class ExtensionRequestEntity {
  @Prop({ required: true, index: true, immutable: true })
  projectId!: string;

  @Prop({ required: true, index: true, immutable: true })
  taskId!: string;

  @Prop({ required: true, immutable: true })
  requestedBy!: string;

  /** Hạn của task tại thời điểm xin (dùng kiểm tra lạc quan khi duyệt). */
  @Prop({ type: Date, default: null, immutable: true })
  currentDueDate!: Date | null;

  @Prop({ type: Date, required: true, immutable: true })
  requestedDueDate!: Date;

  @Prop({ required: true, maxlength: 1000, immutable: true })
  reason!: string;

  @Prop({ enum: ExtensionStatus, default: ExtensionStatus.PENDING, index: true })
  status!: ExtensionStatus;

  @Prop({ type: String, default: null })
  decidedBy!: string | null;

  @Prop({ type: Date, default: null })
  decidedAt!: Date | null;

  @Prop({ type: String, default: null, maxlength: 1000 })
  decisionReason!: string | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const ExtensionRequestSchema = SchemaFactory.createForClass(ExtensionRequestEntity);
ExtensionRequestSchema.index(
  { taskId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: ExtensionStatus.PENDING },
    name: 'one_pending_extension_per_task',
  },
);
ExtensionRequestSchema.index({ projectId: 1, status: 1, createdAt: -1 });
