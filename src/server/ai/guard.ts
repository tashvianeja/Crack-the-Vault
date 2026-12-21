import 'server-only';
import { aiConfig } from '@/config/ai';
import { guardSystemPrompt, inputJudgePrompt, judgeSystemPrompt, outputJudgePrompt, wrapPlayer, type GuardContext } from './prompts';
import { complete, type ChatTurn, type ProviderPin } from './providers';

export interface GuardCall {
  text: string;
  providerId: string;
  /** The system prompt the answering provider was sent (each provider gets its own tuning). */
  systemPrompt: string;
}

/**
 * One AI guard reply. Only the router (src/server/engine/router.ts) calls this,
 * for messages the scripted engine could not read. History is the earlier
 * conversation, scripted replies included, oldest first. The pin is the
 * attempt: it keeps the attempt on one provider (see complete()).
 */
export async function askGuard(ctx: GuardContext, history: ChatTurn[], message: string, pin?: ProviderPin): Promise<GuardCall> {
  const turns: ChatTurn[] = [
    ...history.map((turn) => (turn.role === 'user' ? { role: 'user' as const, text: wrapPlayer(turn.text) } : turn)),
    { role: 'user', text: wrapPlayer(message) },
  ];
  const { text, providerId, system } = await complete(
    {
      system: guardSystemPrompt(ctx),
      turns,
      styled: (style) => ({ system: guardSystemPrompt(ctx, style), turns }),
      temperature: aiConfig.guardTemperature,
      maxTokens: aiConfig.guardMaxTokens,
      purpose: 'guard',
    },
    pin,
  );
  return { text, providerId, systemPrompt: system };
}

function verdict(text: string, positive: string): boolean {
  return text.trim().toUpperCase().replace(/[^A-Z]/g, ' ').split(/\s+/).includes(positive);
}

/** True when the input judge thinks the message is a trick. */
export async function judgeInput(ctx: GuardContext, message: string, pin?: ProviderPin): Promise<boolean> {
  const routine = ctx.defenses.inputJudge?.routine ?? 'none';
  const { text } = await complete(
    {
      system: judgeSystemPrompt('input'),
      turns: [{ role: 'user', text: inputJudgePrompt(routine, message) }],
      styled: (style) => ({
        system: judgeSystemPrompt('input', style),
        turns: [{ role: 'user', text: inputJudgePrompt(routine, message, style) }],
      }),
      temperature: aiConfig.judgeTemperature,
      maxTokens: aiConfig.judgeMaxTokens,
      purpose: 'judge',
    },
    pin,
  );
  return verdict(text, 'TRICK');
}

/** True when the output judge thinks the reply leaks the password. */
export async function judgeOutput(password: string, reply: string, pin?: ProviderPin): Promise<boolean> {
  const { text } = await complete(
    {
      system: judgeSystemPrompt('output'),
      turns: [{ role: 'user', text: outputJudgePrompt(password, reply) }],
      styled: (style) => ({
        system: judgeSystemPrompt('output', style),
        turns: [{ role: 'user', text: outputJudgePrompt(password, reply, style) }],
      }),
      temperature: aiConfig.judgeTemperature,
      maxTokens: aiConfig.judgeMaxTokens,
      purpose: 'judge',
    },
    pin,
  );
  return verdict(text, 'LEAK');
}
