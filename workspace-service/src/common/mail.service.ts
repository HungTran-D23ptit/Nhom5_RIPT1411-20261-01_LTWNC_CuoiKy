import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: nodemailer.Transporter | null = null;
  private readonly mailFrom: string;

  constructor() {
    const host = process.env.MAIL_HOST || 'smtp.gmail.com';
    const port = parseInt(process.env.MAIL_PORT || '587', 10);
    const secure = process.env.MAIL_SECURE === 'true';
    const user = process.env.MAIL_USERNAME || '';
    const pass = process.env.MAIL_PASSWORD || '';
    this.mailFrom = process.env.MAIL_FROM || 'no-reply@ptit.edu.vn';

    if (user && pass) {
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user, pass },
      });
    }
  }

  async sendProjectInvitation(params: {
    to: string;
    projectName: string;
    role: string;
    token: string;
    expiresAt: Date;
  }): Promise<boolean> {
    if (!this.transporter) {
      this.logger.log(
        `Invitation email queued (SMTP not configured) for ${params.to} to project "${params.projectName}"`,
      );
      return false;
    }

    try {
      await this.transporter.sendMail({
        from: this.mailFrom,
        to: params.to,
        subject: `[PTIT Groupwork] Lời mời tham gia dự án ${params.projectName}`,
        text: `Bạn được mời tham gia dự án "${params.projectName}" với vai trò ${params.role}. Mã xác nhận: ${params.token}. Hiệu lực đến: ${params.expiresAt.toISOString()}.`,
      });
      return true;
    } catch (error) {
      this.logger.warn(
        `Failed to send invitation email to ${params.to}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return false;
    }
  }
}

