import { BadRequestException, ConflictException } from '@nestjs/common';

export function formatRequirementCode(sequence: number): string {
  return `REQ-${String(sequence).padStart(3, '0')}`;
}

export function isAccepted(acceptance: { status?: string } | null | undefined): boolean {
  return typeof acceptance?.status === 'string' && acceptance.status.toUpperCase() === 'ACCEPTED';
}

/** Yêu cầu đã được nghiệm thu thì không sửa nội dung (tránh đổi nghĩa sau khi đã chấp nhận). */
export function assertCanEditRequirement(requirement: { acceptance?: { status?: string } | null }, changes: object): void {
  if (!Object.keys(changes).length) throw new BadRequestException('Nothing to update');
  if (isAccepted(requirement.acceptance)) {
    throw new ConflictException('Requirement was already accepted and can no longer be edited');
  }
}

/** Không xóa yêu cầu còn minh chứng liên kết: gỡ liên kết trước (DELETE .../evidence-links/:linkId). */
export function assertCanDeleteRequirement(evidenceLinkCount: number): void {
  if (evidenceLinkCount > 0) {
    throw new ConflictException('Requirement still has linked evidence; remove the links first');
  }
}
