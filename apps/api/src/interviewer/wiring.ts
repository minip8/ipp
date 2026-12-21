import type { AiModelOption, AiProvider } from '@ipp/contracts';
import {
  createInterviewer,
  defaultModelFor,
  listProviderModels,
  type VerifyResult,
  verifyProviderKey,
} from '@ipp/interviewer';
import type { Config } from '../config';
import type { InterviewerFactory } from './host';

export const interviewerConfig = (config: Config) => ({
  model: config.interviewerModel,
  models: config.interviewerModels,
});

export const defaultModel = (config: Config, provider: AiProvider) =>
  defaultModelFor(interviewerConfig(config), provider);

export function defaultInterviewerFactory(config: Config): InterviewerFactory {
  return (deps) => createInterviewer(interviewerConfig(config), deps);
}

export type KeyVerifier = (apiKey: string, provider: AiProvider) => Promise<VerifyResult>;

export function defaultKeyVerifier(config: Config): KeyVerifier {
  return (apiKey, provider) => verifyProviderKey(provider, apiKey, defaultModel(config, provider));
}

export type ModelLister = (apiKey: string, provider: AiProvider) => Promise<AiModelOption[]>;

export function defaultModelLister(config: Config): ModelLister {
  return (apiKey, provider) => listProviderModels(provider, apiKey, defaultModel(config, provider));
}
