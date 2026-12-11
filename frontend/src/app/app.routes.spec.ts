import { routes } from './app.routes';
import { authGuard } from './core/auth.guard';

describe('app routes', () => {
  it('exposes protected messages routes', () => {
    const root = routes.find((route) => route.path === '');
    const children = root?.children ?? [];

    const messages = children.find((route) => route.path === 'messages');
    const detail = children.find((route) => route.path === 'messages/:id');

    expect(messages?.canActivate).toContain(authGuard);
    expect(detail?.canActivate).toContain(authGuard);

    const messagesComponent = messages?.loadComponent as (() => Promise<unknown>) | undefined;
    const detailComponent = detail?.loadComponent as (() => Promise<unknown>) | undefined;
    expect(typeof messagesComponent).toBe('function');
    expect(typeof detailComponent).toBe('function');
  });
});
