import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { RagService } from '../rag/rag.service';
import { AskTutorDto } from './tutor.dto';
export declare class TutorService {
    private readonly prisma;
    private readonly config;
    private readonly ragService;
    private openai;
    constructor(prisma: PrismaService, config: ConfigService, ragService: RagService);
    ask(dto: AskTutorDto, userId: string): Promise<{
        answer: string;
    }>;
}
