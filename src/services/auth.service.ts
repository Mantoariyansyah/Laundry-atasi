import { env } from '@/lib/env';
import { mockRepository } from '@/mocks/repository';
import type { LoginInput, SessionUser } from '@/types/domain';
import { httpRequest, jsonBody } from './http';

export const authApi = {
  login(input: LoginInput): Promise<SessionUser> {
    if (env.useMock) return mockRepository.login(input);
    return httpRequest<SessionUser>('/auth/login', { method: 'POST', body: jsonBody(input) });
  },
  changePin(currentPin: string, newPin: string): Promise<void> {
    if (env.useMock) return mockRepository.changePin(currentPin, newPin);
    return httpRequest<void>('/auth/pin', { method: 'POST', body: jsonBody({ currentPin, newPin }) });
  },
};
