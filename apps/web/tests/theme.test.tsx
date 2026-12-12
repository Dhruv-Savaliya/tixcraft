import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ThemeSelector } from '@/components/layout/theme-selector';
import { THEME_KEY, applyTheme, parseTheme, themeInitScript } from '@/lib/theme';

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});
afterEach(() => {
  delete document.documentElement.dataset.theme;
});

describe('theme helpers', () => {
  it.each([
    ['light', 'light'],
    ['dark', 'dark'],
    ['system', 'system'],
    ['purple', 'system'],
    [null, 'system'],
    ['', 'system'],
  ])('parseTheme(%j) -> %s', (raw, expected) => {
    expect(parseTheme(raw)).toBe(expected);
  });

  it('applyTheme sets data-theme and persists explicit choices', () => {
    applyTheme('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem(THEME_KEY)).toBe('dark');
  });

  it('applyTheme("system") removes the attribute and the stored choice so the OS decides', () => {
    applyTheme('light');
    applyTheme('system');
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(localStorage.getItem(THEME_KEY)).toBeNull();
  });
});

describe('themeInitScript (runs before first paint to avoid a flash)', () => {
  const run = () => new Function(themeInitScript)();

  it('applies the stored theme', () => {
    localStorage.setItem(THEME_KEY, 'dark');
    run();
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('ignores junk and leaves the system default', () => {
    localStorage.setItem(THEME_KEY, '<script>');
    run();
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it('never throws when storage is blocked', () => {
    const original = Storage.prototype.getItem;
    Storage.prototype.getItem = () => {
      throw new Error('blocked');
    };
    try {
      expect(run).not.toThrow();
    } finally {
      Storage.prototype.getItem = original;
    }
  });
});

describe('ThemeSelector', () => {
  it('offers System, Light and Dark as one labelled radio group, defaulting to System', () => {
    render(<ThemeSelector />);
    const group = screen.getByRole('radiogroup', { name: /theme/i });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'System' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Light' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Dark' })).not.toBeChecked();
  });

  it('switching applies the theme immediately and remembers it', async () => {
    const user = userEvent.setup();
    render(<ThemeSelector />);

    await user.click(screen.getByRole('radio', { name: 'Dark' }));

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem(THEME_KEY)).toBe('dark');
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();

    await user.click(screen.getByRole('radio', { name: 'System' }));
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(screen.getByRole('radio', { name: 'System' })).toBeChecked();
  });

  it('reflects a previously saved choice on first render', () => {
    localStorage.setItem(THEME_KEY, 'light');
    render(<ThemeSelector />);
    expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
  });
});
