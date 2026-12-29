import { env } from '@/lib/env';
import { mockRepository } from '@/mocks/repository';
import type { BranchOption, LoginInput, SessionUser } from '@/types/domain';
import { httpRequest, jsonBody } from './http';

export const authApi = {
  /** Active branches for the POS login branch picker (public, contains no PINs). */
  branches(): Promise<BranchOption[]> {
    if (env.useMock) {
      return mockRepository.listBranches().then((branches) => branches.map(({ code, name, city }) => ({ code, name, city })));
    }
    return httpRequest<BranchOption[]>('/auth/branches');
  },
  login(input: LoginInput): Promise<SessionUser> {
    if (env.useMock) return mockRepository.login(input);
    return httpRequest<SessionUser>('/auth/login', { method: 'POST', body: jsonBody(input) });
  },
  changePin(currentPin: string, newPin: string): Promise<void> {
    if (env.useMock) return mockRepository.changePin(currentPin, newPin);
    return httpRequest<void>('/auth/pin', { method: 'POST', body: jsonBody({ currentPin, newPin }) });
  },
};
