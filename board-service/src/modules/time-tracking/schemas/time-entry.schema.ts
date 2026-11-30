import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type TimeEntryDocument = HydratedDocument<TimeEntryEntity>;

/** Một phiên bấm giờ trên task (mục 40 — Time Tracking). */
@Schema({ collection: 'time_entries', timestamps: true })
export class TimeEntryEntity {
  @Prop({ required: true, index: true, immutable: true })
  projectId!: string;

  @Prop({ required: true, index: true, immutable: true })
  taskId!: string;

  @Prop({ required: true, index: true, immutable: true })
  userId!: string;

  @Prop({ type: Date, required: true, immutable: true })
  startedAt!: Date;

  @Prop({ type: Date, default: null })
  endedAt!: Date | null;

  /** Số giây của phiên; `null` khi phiên đang chạy. */
  @Prop({ type: Number, default: null, min: 0 })
  durationSeconds!: number | null;

  /** `true` khi đang chạy; bị xóa khi dừng. Dùng cho unique index: mỗi người chỉ 1 phiên đang chạy. */
  @Prop({ type: Boolean })
  running?: boolean;

  @Prop({ type: String, default: null, maxlength: 500 })
  note!: string | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export const TimeEntrySchema = SchemaFactory.createForClass(TimeEntryEntity);
TimeEntrySchema.index(
  { userId: 1 },
  {
    unique: true,
    partialFilterExpression: { running: true },
    name: 'one_running_timer_per_user',
  },
);
TimeEntrySchema.index({ projectId: 1, taskId: 1, startedAt: -1 });
