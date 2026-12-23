import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import type { SoftDeleteModel } from 'soft-delete-plugin-mongoose';
import { Job, JobDocument } from '../jobs/schemas/job.schema';
import { Company, CompanyDocument } from '../companies/schemas/company.schema';
import { Message } from './schemas/message.schema';
import { SearchService } from '../search/search.service';

export interface BotReplyResult {
  reply: string;
  quickReplies?: string[];
  shouldHandoverToAdmin?: boolean;
}

@Injectable()
export class ChatbotService {
  private readonly logger = new Logger(ChatbotService.name);

  constructor(
    private readonly configService: ConfigService,
    @InjectModel(Job.name)
    private readonly jobModel: SoftDeleteModel<JobDocument>,
    @InjectModel(Company.name)
    private readonly companyModel: SoftDeleteModel<CompanyDocument>,
    private readonly searchService: SearchService,
  ) {}

  getWelcomeMessage(): { content: string; quickReplies: string[] } {
    return {
      content:
        'Xin chào! Mình là Trợ lý AI hỗ trợ tuyển dụng 24/7. Bạn có thể hỏi mình về việc làm đang tuyển, công ty, cách nộp CV hoặc nhấn "Gặp Admin" bất cứ lúc nào để trò chuyện trực tiếp với nhân viên hỗ trợ nhé!',
      quickReplies: [
        'Việc làm nổi bật',
        'Danh sách công ty',
        'Cách nộp CV ứng tuyển',
        'Gặp Admin hỗ trợ',
      ],
    };
  }

  async generateReply(
    userMessage: string,
    recentMessages: Message[] = [],
  ): Promise<BotReplyResult> {
    const trimmed = userMessage.trim();
    const normalized = trimmed.toLowerCase();

    // 1. Kiểm tra nếu người dùng muốn chuyển sang Admin trực tiếp
    if (this.isHandoverRequest(normalized)) {
      return {
        reply:
          'Mình đã chuyển cuộc trò chuyện sang chế độ **Chat với Admin**. Nhân viên hỗ trợ sẽ phản hồi bạn trong giây lát. Bạn cũng có thể nhắn thêm chi tiết cần hỗ trợ ngay bên dưới nhé!',
        quickReplies: ['Quay lại chat với Bot'],
        shouldHandoverToAdmin: true,
      };
    }

    // 2. Truy vấn dữ liệu thật từ MongoDB để làm ngữ cảnh cho AI (và dùng cho fallback)
    const { jobs, companies, hasStrictFilter } =
      await this.fetchRelevantDbContext(trimmed);

    // 3. Gọi 9router (OpenAI-compatible /v1/chat/completions)
    const aiReply = await this.callAiProvider(
      trimmed,
      recentMessages,
      jobs,
      companies,
    );
    if (aiReply) {
      return {
        reply: aiReply,
        quickReplies: this.suggestQuickReplies(normalized),
      };
    }

    // 4. Fallback Rule-based + Dữ liệu DB nếu 9router chưa chạy hoặc lỗi
    return this.buildFallbackReply(normalized, jobs, companies, hasStrictFilter);
  }

  private isHandoverRequest(normalized: string): boolean {
    const keywords = [
      'gặp admin',
      'gap admin',
      'chat với admin',
      'chat voi admin',
      'nhân viên hỗ trợ',
      'nhan vien ho tro',
      'gặp nhân viên',
      'gap nhan vien',
      'gặp người thật',
      'gap nguoi that',
      'tư vấn viên',
      'tu van vien',
      'kết nối admin',
      'ket noi admin',
      'liên hệ admin',
      'lien he admin',
    ];
    return keywords.some((kw) => normalized.includes(kw));
  }

  private parseSalaryFilter(query: string): { $gte?: number; $lte?: number } | null {
    const q = query.toLowerCase().replace(/,/g, '.');

    const toVnd = (numStr: string, hasMillionUnit: boolean) => {
      const cleaned = numStr.replace(/\.(?=\d{3}\b)/g, '');
      const val = parseFloat(cleaned);
      if (isNaN(val)) return null;
      if (hasMillionUnit || val < 1000) return Math.round(val * 1_000_000);
      return Math.round(val);
    };

    // Khoảng: "từ 10 đến 20 triệu" hoặc "10 - 20 triệu"
    const rangeMatch = q.match(
      /(?:từ\s*)?(\d+(?:[.,]\d+)?)\s*(?:triệu|tr|m)?\s*(?:đến|den|-|~|tới|toi)\s*(\d+(?:[.,]\d+)?)\s*(triệu|trieu|tr|m|đ|vnd)?/i,
    );
    if (rangeMatch) {
      const hasUnit = Boolean(rangeMatch[3] && /triệu|trieu|tr|m/i.test(rangeMatch[3]));
      const min = toVnd(rangeMatch[1], hasUnit);
      const max = toVnd(rangeMatch[2], hasUnit);
      if (min !== null && max !== null) {
        return { $gte: Math.min(min, max), $lte: Math.max(min, max) };
      }
    }

    // Dưới / tối đa / <=
    const maxMatch = q.match(
      /(?:dưới|duoi|tối đa|toi da|không quá|khong qua|nhỏ hơn|nho hon|<=|<)\s*(\d+(?:[.,]\d+)?)\s*(triệu|trieu|tr|m|đ|vnd)?/i,
    );
    if (maxMatch) {
      const hasUnit = Boolean(maxMatch[2] && /triệu|trieu|tr|m/i.test(maxMatch[2]));
      const max = toVnd(maxMatch[1], hasUnit);
      if (max !== null) return { $lte: max };
    }

    // Trên / tối thiểu / từ X triệu / >=
    const minMatch = q.match(
      /(?:trên|tren|tối thiểu|toi thieu|lớn hơn|lon hon|từ|tu|>=|>)\s*(\d+(?:[.,]\d+)?)\s*(triệu|trieu|tr|m|đ|vnd)?/i,
    );
    if (minMatch) {
      const hasUnit = Boolean(minMatch[2] && /triệu|trieu|tr|m/i.test(minMatch[2]));
      const min = toVnd(minMatch[1], hasUnit);
      if (min !== null) return { $gte: min };
    }

    return null;
  }

  private parseLocationFilter(query: string): string | null {
    const q = query.toLowerCase();
    if (/(hà nội|ha noi|\bhn\b|hanoi)/i.test(q)) return 'HANOI';
    if (/(hồ chí minh|ho chi minh|tphcm|\bhcm\b|sài gòn|sai gon|hochiminh)/i.test(q)) {
      return 'HOCHIMINH';
    }
    if (/(đà nẵng|da nang|\bdn\b|danang)/i.test(q)) return 'DANANG';
    return null;
  }

  private async fetchRelevantDbContext(query: string) {
    const salaryFilter = this.parseSalaryFilter(query);
    const locationFilter = this.parseLocationFilter(query);
    const hasStrictFilter = Boolean(salaryFilter || locationFilter);

    const tokens = query
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s+#.]/gu, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2 && !this.isStopWord(t) && !/^\d+$/.test(t));

    // Ưu tiên truy vấn ngữ cảnh bằng Elasticsearch (full-text + fuzzy + tiếng Việt không dấu)
    const esResult = await this.searchService.searchForChatbot({
      query: tokens.length > 0 ? tokens.join(' ') : query,
      minSalary: salaryFilter?.$gte,
      maxSalary: salaryFilter?.$lte,
      location: locationFilter,
      jobLimit: 10,
      companyLimit: 5,
    });

    if (esResult && (esResult.jobs.length > 0 || esResult.companies.length > 0 || hasStrictFilter)) {
      return {
        jobs: esResult.jobs as JobDocument[],
        companies: esResult.companies as CompanyDocument[],
        hasStrictFilter,
      };
    }

    const regexPattern =
      tokens.length > 0
        ? new RegExp(
            tokens.slice(0, 5).map(this.escapeRegex).join('|'),
            'i',
          )
        : null;

    let jobs: JobDocument[] = [];
    let companies: CompanyDocument[] = [];

    try {
      const baseJobFilter: Record<string, any> = {
        isActive: true,
        isDeleted: { $ne: true },
      };
      if (salaryFilter) baseJobFilter.salary = salaryFilter;
      if (locationFilter) baseJobFilter.location = new RegExp(locationFilter, 'i');

      if (regexPattern) {
        jobs = await this.jobModel
          .find({
            ...baseJobFilter,
            $or: [
              { name: regexPattern },
              { skills: regexPattern },
              { location: regexPattern },
              { level: regexPattern },
              { 'company.name': regexPattern },
            ],
          })
          .sort({ salary: 1, updatedAt: -1 })
          .limit(10)
          .exec();
      }

      // Nếu lọc theo từ khóa không ra kết quả, vẫn giữ nguyên điều kiện lương/địa điểm (nếu có)
      if (jobs.length === 0) {
        jobs = await this.jobModel
          .find(baseJobFilter)
          .sort({ updatedAt: -1 })
          .limit(10)
          .exec();
      }

      if (regexPattern) {
        companies = await this.companyModel
          .find({
            isDeleted: { $ne: true },
            $or: [{ name: regexPattern }, { address: regexPattern }],
          })
          .sort({ updatedAt: -1 })
          .limit(5)
          .exec();
      }

      if (companies.length === 0) {
        companies = await this.companyModel
          .find({ isDeleted: { $ne: true } })
          .sort({ updatedAt: -1 })
          .limit(5)
          .exec();
      }
    } catch (error: any) {
      this.logger.warn(`Failed to fetch DB context for chatbot: ${error?.message}`);
    }

    return { jobs, companies, hasStrictFilter };
  }

  private async callAiProvider(
    userMessage: string,
    recentMessages: Message[],
    jobs: JobDocument[],
    companies: CompanyDocument[],
  ): Promise<string | null> {
    const baseUrl = this.configService.get<string>('AI_BASE_URL')?.trim();
    const apiKey = this.configService.get<string>('AI_API_KEY')?.trim();
    const model =
      this.configService.get<string>('AI_MODEL')?.trim() || 'hydrogen-low';

    if (!baseUrl || !apiKey) {
      return null;
    }

    const endpoint = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;

    const jobsSummary =
      jobs.length > 0
        ? jobs
            .map(
              (j, idx) =>
                `${idx + 1}. ${j.name} | Công ty: ${j.company?.name || 'N/A'} | Địa điểm: ${j.location || 'N/A'} | Lương: ${this.formatSalary(j.salary)} | Level: ${j.level || 'N/A'} | Kỹ năng: ${(j.skills || []).join(', ')}`,
            )
            .join('\n')
        : 'Hiện chưa có việc làm nào phù hợp trong hệ thống.';

    const companiesSummary =
      companies.length > 0
        ? companies
            .map(
              (c, idx) =>
                `${idx + 1}. ${c.name} | Địa chỉ: ${c.address || 'Chưa cập nhật'}`,
            )
            .join('\n')
        : 'Hiện chưa có dữ liệu công ty.';

    const systemPrompt = [
      'Bạn là Trợ lý AI chăm sóc khách hàng và tư vấn tuyển dụng của website tìm việc IT.',
      'Hãy trả lời bằng tiếng Việt, thân thiện, ngắn gọn, rõ ràng (tối đa khoảng 150-200 từ).',
      'Chỉ sử dụng thông tin việc làm và công ty được cung cấp dưới đây nếu người dùng hỏi về tin tuyển dụng trên hệ thống; tuyệt đối không bịa đặt tên công việc hoặc mức lương không có trong dữ liệu.',
      'Nếu người dùng gặp vấn đề cần xử lý thủ công (khiếu nại, lỗi tài khoản, liên hệ trực tiếp), hãy gợi ý họ bấm nút "Gặp Admin" trên thanh tiêu đề khung chat.',
      '',
      '--- DỮ LIỆU VIỆC LÀM ĐANG TUYỂN TRÊN HỆ THỐNG ---',
      jobsSummary,
      '',
      '--- DỮ LIỆU CÔNG TY TRÊN HỆ THỐNG ---',
      companiesSummary,
    ].join('\n');

    // Lấy tối đa 8 tin nhắn gần nhất làm lịch sử hội thoại
    const historyPayload = recentMessages
      .slice(-8)
      .filter((m) => m.content?.trim())
      .map((m) => ({
        role:
          m.senderRole === 'BOT' || m.senderRole === 'ADMIN'
            ? ('assistant' as const)
            : ('user' as const),
        content: m.content,
      }));

    // Đảm bảo tin nhắn cuối là câu hỏi hiện tại của người dùng
    const lastHistory = historyPayload[historyPayload.length - 1];
    if (
      !lastHistory ||
      lastHistory.role !== 'user' ||
      lastHistory.content !== userMessage
    ) {
      historyPayload.push({ role: 'user', content: userMessage });
    }

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: systemPrompt },
            ...historyPayload,
          ],
          temperature: 0.5,
          max_tokens: 500,
        }),
        signal: AbortSignal.timeout(20000),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        this.logger.warn(
          `AI provider returned ${response.status} (${model}): ${errText.slice(0, 200)}`,
        );
        return null;
      }

      const data: any = await response.json();
      const content = data?.choices?.[0]?.message?.content?.trim();
      return content || null;
    } catch (error: any) {
      this.logger.warn(`AI provider call failed: ${error?.message}`);
      return null;
    }
  }

  private buildFallbackReply(
    normalized: string,
    jobs: JobDocument[],
    companies: CompanyDocument[],
    hasStrictFilter = false,
  ): BotReplyResult {
    // Chào hỏi
    if (
      /^(xin chào|chào|hello|hi|hey|alo|chao)\b/i.test(normalized)
    ) {
      return {
        reply:
          'Chào bạn! Mình là Trợ lý AI hỗ trợ tuyển dụng. Bạn đang cần tìm việc làm, tra cứu công ty hay hướng dẫn nộp CV?',
        quickReplies: [
          'Việc làm nổi bật',
          'Danh sách công ty',
          'Cách nộp CV ứng tuyển',
          'Gặp Admin hỗ trợ',
        ],
      };
    }

    // Hướng dẫn nộp CV / ứng tuyển
    if (
      normalized.includes('cv') ||
      normalized.includes('ứng tuyển') ||
      normalized.includes('ung tuyen') ||
      normalized.includes('apply')
    ) {
      return {
        reply:
          'Để nộp CV ứng tuyển:\n1. Đăng nhập tài khoản (hoặc đăng ký miễn phí).\n2. Chọn công việc bạn quan tâm ở trang Việc làm.\n3. Nhấn nút "Apply Now" và tải file CV (PDF/DOCX) lên.\n4. Theo dõi trạng thái hồ sơ trong mục Quản lý tài khoản.',
        quickReplies: ['Việc làm nổi bật', 'Gặp Admin hỗ trợ'],
      };
    }

    // Hỏi về công ty
    if (
      normalized.includes('công ty') ||
      normalized.includes('cong ty') ||
      normalized.includes('company')
    ) {
      if (companies.length > 0) {
        const list = companies
          .map(
            (c, i) =>
              `${i + 1}. ${c.name}${c.address ? ` (${c.address})` : ''}`,
          )
          .join('\n');
        return {
          reply: `Một số công ty đang hoạt động trên hệ thống:\n${list}\n\nBạn có thể vào mục "Top Công ty IT" trên thanh menu để xem chi tiết nhé!`,
          quickReplies: ['Việc làm nổi bật', 'Gặp Admin hỗ trợ'],
        };
      }
    }

    // Hỏi về việc làm / lương / kỹ năng
    if (
      hasStrictFilter ||
      normalized.includes('việc') ||
      normalized.includes('viec') ||
      normalized.includes('job') ||
      normalized.includes('tuyển') ||
      normalized.includes('tuyen') ||
      normalized.includes('lương') ||
      normalized.includes('luong') ||
      normalized.includes('triệu') ||
      normalized.includes('trieu') ||
      normalized.includes('react') ||
      normalized.includes('java') ||
      normalized.includes('node') ||
      normalized.includes('nest') ||
      normalized.includes('frontend') ||
      normalized.includes('backend')
    ) {
      if (jobs.length > 0) {
        const list = jobs
          .slice(0, 5)
          .map(
            (j, i) =>
              `${i + 1}. ${j.name} - ${j.company?.name || 'Công ty'} (${j.location || 'N/A'}) | Lương: ${this.formatSalary(j.salary)}`,
          )
          .join('\n');
        return {
          reply: `Dưới đây là một số việc làm đang tuyển phù hợp:\n${list}\n\nBạn muốn tìm theo kỹ năng hoặc khu vực cụ thể nào nữa không?`,
          quickReplies: ['Cách nộp CV ứng tuyển', 'Gặp Admin hỗ trợ'],
        };
      }
      if (hasStrictFilter) {
        return {
          reply:
            'Hiện tại hệ thống chưa có việc làm nào khớp đúng mức lương/khu vực bạn yêu cầu. Bạn có thể thử khoảng lương khác hoặc nhấn "Gặp Admin hỗ trợ" để được tư vấn thêm nhé!',
          quickReplies: ['Việc làm nổi bật', 'Gặp Admin hỗ trợ'],
        };
      }
    }

    // Mặc định
    return {
      reply:
        'Cảm ơn bạn đã nhắn tin! Mình có thể giúp bạn tìm việc làm theo kỹ năng/địa điểm, xem danh sách công ty hoặc hướng dẫn nộp CV. Nếu cần hỗ trợ chi tiết hơn, bạn có thể nhấn "Gặp Admin hỗ trợ" nhé!',
      quickReplies: [
        'Việc làm nổi bật',
        'Danh sách công ty',
        'Cách nộp CV ứng tuyển',
        'Gặp Admin hỗ trợ',
      ],
    };
  }

  private suggestQuickReplies(normalized: string): string[] {
    if (normalized.includes('cv') || normalized.includes('ứng tuyển')) {
      return ['Việc làm nổi bật', 'Gặp Admin hỗ trợ'];
    }
    if (normalized.includes('công ty')) {
      return ['Việc làm nổi bật', 'Cách nộp CV ứng tuyển', 'Gặp Admin hỗ trợ'];
    }
    return ['Việc làm nổi bật', 'Cách nộp CV ứng tuyển', 'Gặp Admin hỗ trợ'];
  }

  private formatSalary(salary?: number): string {
    if (!salary) return 'Thỏa thuận';
    return `${salary.toLocaleString('vi-VN')} đ`;
  }

  private escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  private isStopWord(word: string): boolean {
    const stopWords = new Set([
      'tôi',
      'toi',
      'mình',
      'minh',
      'bạn',
      'ban',
      'cho',
      'hỏi',
      'hoi',
      'muốn',
      'muon',
      'cần',
      'can',
      'tìm',
      'tim',
      'về',
      've',
      'các',
      'cac',
      'những',
      'nhung',
      'nào',
      'nao',
      'không',
      'khong',
      'được',
      'duoc',
      'có',
      'co',
      'là',
      'la',
      'và',
      'va',
      'với',
      'voi',
      'của',
      'cua',
      'ở',
      'tại',
      'tai',
      'đang',
      'dang',
      'xin',
      'chào',
      'chao',
      'giúp',
      'giup',
    ]);
    return stopWords.has(word);
  }
}
