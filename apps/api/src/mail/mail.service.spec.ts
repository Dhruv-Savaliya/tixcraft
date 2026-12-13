import { MailService } from './mail.service';

const config = (over: Record<string, string> = {}) => ({
  get: (key: string) =>
    ({
      MAIL_PROVIDER: 'brevo',
      BREVO_API_KEY: 'test-key',
      MAIL_FROM_NAME: 'Tixcraft',
      MAIL_FROM_EMAIL: 'no-reply@example.com',
      ...over,
    })[key],
});
const message = { to: 'a@b.co', subject: 'Hi', html: '<p>Hi</p>', text: 'Hi' };

describe('MailService', () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });

  it('posts to the Brevo REST API with the api-key header and both bodies', async () => {
    const fetchMock = jest.fn().mockResolvedValue({ ok: true, status: 201 });
    global.fetch = fetchMock as never;

    expect(await new MailService(config() as never).send(message)).toBe(true);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(init.headers['api-key']).toBe('test-key');
    const body = JSON.parse(init.body);
    expect(body.sender).toEqual({ name: 'Tixcraft', email: 'no-reply@example.com' });
    expect(body.to).toEqual([{ email: 'a@b.co' }]);
    expect(body.htmlContent).toBe('<p>Hi</p>');
    expect(body.textContent).toBe('Hi');
  });

  it('returns false instead of throwing when the provider rejects or the network fails', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 401 }) as never;
    expect(await new MailService(config() as never).send(message)).toBe(false);
    global.fetch = jest.fn().mockRejectedValue(new Error('offline')) as never;
    expect(await new MailService(config() as never).send(message)).toBe(false);
  });

  it('does nothing (and reports false) when the provider is none or the key is missing', async () => {
    const fetchMock = jest.fn();
    global.fetch = fetchMock as never;
    expect(await new MailService(config({ MAIL_PROVIDER: 'none' }) as never).send(message)).toBe(
      false,
    );
    expect(await new MailService(config({ BREVO_API_KEY: '' }) as never).send(message)).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
