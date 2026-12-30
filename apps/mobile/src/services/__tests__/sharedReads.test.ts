/** ABA-1116: identical reads that overlap are one request, unless something was written in between. */
import { HttpClient } from '../http-client';
import { fetchWithTimeout } from '../requestTimeout';

jest.mock('../secureStorage', () => ({
  secureStorage: { getItem: jest.fn(async () => 'token-1'), setItem: jest.fn(), removeItem: jest.fn() },
}));
jest.mock('../connectivity', () => ({ reportApiFetchFailure: jest.fn(), reportApiResponse: jest.fn() }));
jest.mock('@/features/about/clientHeaders', () => ({ clientHeaders: () => ({}) }));

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 1));

function setup() {
  let account = 'acc-1';
  const answers: Array<(body: unknown, status?: number) => void> = [];
  const fetchMock = jest.fn(
    () =>
      new Promise((resolve) =>
        answers.push((body, status = 200) =>
          resolve({ ok: status < 400, status, text: async () => JSON.stringify(body) }),
        ),
      ),
  );
  (global as any).fetch = fetchMock;
  const client = new HttpClient('http://api');
  client.setAccountIdGetter(() => account);
  return { client, fetchMock, answers, switchTo: (id: string) => { account = id; } };
}

describe('overlapping reads', () => {
  it('share one request, and each caller gets its own copy', async () => {
    const { client, fetchMock, answers } = setup();
    const both = [client.request<any>('/categories'), client.request<any>('/categories')];
    await tick();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    answers[0]({ rows: [1] });
    const [a, b] = await Promise.all(both);
    a.rows.push(2);
    expect(b).toEqual({ rows: [1] });

    void client.request('/categories');
    await tick();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('do not mix accounts or addresses, nor join a read its caller can cancel', async () => {
    const { client, fetchMock, switchTo } = setup();
    void client.request('/categories');
    void client.request('/categories?type=income');
    void client.request('/categories', { signal: new AbortController().signal });
    await tick();
    switchTo('acc-2');
    void client.request('/categories');
    await tick();
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('a read after a write asks again, whether the write is running, finished or an upload', async () => {
    const { client, fetchMock, answers } = setup();
    void client.request('/budgets');
    await tick();
    const write = client.request('/budgets', { method: 'POST', body: '{}' });
    await tick();
    void client.request('/budgets');
    await tick();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    answers[1]({});
    await write;
    void client.request('/budgets');
    await tick();
    expect(fetchMock).toHaveBeenCalledTimes(4);
    void fetchWithTimeout('http://api/upload', { method: 'POST' }, 1000).catch(() => undefined);
    void client.request('/budgets');
    await tick();
    expect(fetchMock).toHaveBeenCalledTimes(6);
    answers.forEach((answer) => answer({}));
  });

  it('a failure reaches every caller and is not remembered', async () => {
    const { client, fetchMock, answers } = setup();
    const both = [client.request('/tags'), client.request('/tags')].map((p) => p.catch((e) => e.status));
    await tick();
    answers[0]({ message: 'no' }, 400);
    await expect(Promise.all(both)).resolves.toEqual([400, 400]);
    void client.request('/tags');
    await tick();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
