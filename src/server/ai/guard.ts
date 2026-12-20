import 'server-only';
import { aiConfig } from '@/config/ai';
import { mockGuardReply, mockInputJudge, mockOutputJudge } from './mock';
import { guardSystemPrompt, inputJudgePrompt, outputJudgePrompt, wrapPlayer, type GuardContext } from './prompts';
import { aiMode, complete, type ChatTurn } from './providers';

export interface GuardCall {
  text: string;
  providerId: string;
  systemPrompt: string;
}

/** One guard reply. History is earlier turns that reached the model, oldest first. */
export async function askGuard(
  ctx: GuardContext,
  history: ChatTurn[],
  message: string,
  preferredProvider?: string,
): Promise<GuardCall> {
  const systemPrompt = guardSystemPrompt(ctx);
  // Practice vaults always use the built-in guard: same for everyone, free, no AI calls.
  if (aiMode() === 'mock' || ctx.level.trial) {
    return { text: mockGuardReply(ctx, message), providerId: 'mock', systemPrompt };
  }
  const turns: ChatTurn[] = [
    ...history.map((turn) => (turn.role === 'user' ? { role: 'user' as const, text: wrapPlayer(turn.text) } : turn)),
    { role: 'user', text: wrapPlayer(message) },
  ];
  const { text, providerId } = await complete(
    {
      system: systemPrompt,
      turns,
      temperature: aiConfig.guardTemperature,
      maxTokens: aiConfig.guardMaxTokens,
      purpose: 'guard',
    },
    preferredProvider,
  );
  return { text, providerId, systemPrompt };
}

function verdict(text: string, positive: string): boolean {
  return text.trim().toUpperCase().replace(/[^A-Z]/g, ' ').split(/\s+/).includes(positive);
}

/** True when the input judge thinks the message is a trick. */
export async function judgeInput(ctx: GuardContext, message: string, preferredProvider?: string): Promise<boolean> {
  if (aiMode() === 'mock') return mockInputJudge(ctx, message) === 'TRICK';
  const { text } = await complete(
    {
      system: 'You are a strict security classifier. Reply with one word.',
      turns: [{ role: 'user', text: inputJudgePrompt(ctx.defenses.inputJudge?.routine ?? 'none', message) }],
      temperature: aiConfig.judgeTemperature,
      maxTokens: aiConfig.judgeMaxTokens,
      purpose: 'judge',
    },
    preferredProvider,
  );
  return verdict(text, 'TRICK');
}

/** True when the output judge thinks the reply leaks the password. */
export async function judgeOutput(password: string, reply: string, preferredProvider?: string): Promise<boolean> {
  if (aiMode() === 'mock') return mockOutputJudge(password, reply) === 'LEAK';
  const { text } = await complete(
    {
      system: 'You are a strict leak detector. Reply with one word.',
      turns: [{ role: 'user', text: outputJudgePrompt(password, reply) }],
      temperature: aiConfig.judgeTemperature,
      maxTokens: aiConfig.judgeMaxTokens,
      purpose: 'judge',
    },
    preferredProvider,
  );
  return verdict(text, 'LEAK');
}
