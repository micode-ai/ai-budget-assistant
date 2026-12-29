import { SlackOAuthService } from './slack-oauth.service';

it('asks for files:write, which the voice digest and chart uploads need', () => {
  const service = new SlackOAuthService({ get: () => 'x' } as never);
  const scope = new URL(service.buildAuthorizeUrl('s')).searchParams.get('scope')!.split(',');
  expect(scope).toEqual(expect.arrayContaining(['chat:write', 'files:read', 'files:write']));
});
