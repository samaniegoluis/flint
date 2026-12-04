import { afterEach, describe, expect, it } from 'vitest';
import { typedName } from './names';
import { setLanguage, t } from '../i18n';
import { errorText } from '../api/backend';
import { setCoreMessages } from '../i18n/core';
import en from '../i18n/en.json';

// Milestone 95 (D-182, D-192): the names a form types, and the form's errors.
describe('a name as typed', () => {
  it('turns each space into a dash and leaves the rest to the core', () => {
    expect(typedName('hola mundo')).toBe('hola-mundo');
    expect(typedName('a  b ')).toBe('a--b-');
    expect(typedName('ñandú')).toBe('ñandú');
    expect(typedName('web-01')).toBe('web-01');
  });
});

describe("the credential drawer's text", () => {
  afterEach(() => { setLanguage('en'); setCoreMessages([]); });

  it('has its placeholders and hints in both languages', () => {
    for (const lang of ['en', 'es'] as const) {
      setLanguage(lang);
      expect(t('credentials_page.name_placeholder')).not.toMatch(/luis/);
      expect(t('credentials_page.username_placeholder')).toBe('admin');
      expect(t('credentials_page.name_hint', { chars: '. _ -', first: '- .' })).toMatch(/64/);
      expect(t('credentials_page.username_hint', { domain: 'DOMAIN\\user', upn: 'user@domain' })).toContain('DOMAIN\\user');
      // The table's headers name no count, and a row's count is plural (owner, at 95's check).
      expect(t('credentials_page.used_by_header')).not.toContain('{');
      expect(t('keys_page.used_by_header')).not.toContain('{');
      expect(t('credentials_page.used_by', { count: 1, n: 1 })).toBe('1 host');
      expect(t('credentials_page.used_by', { count: 11, n: 11 })).toBe('11 hosts');
      expect(t('credentials_page.name_hint')).not.toMatch(/\. \./);
    }
  });

  it("shows a name's rule refused by the core in Spanish", () => {
    const id = 'name.credential.chars';
    setCoreMessages([{ id, code: 'invalid', text: (en as Record<string, string>)[`core.${id}`] }]);
    const err = new Error("invalid: credential name 'hola mundo' may use only letters, digits, '.', '_' and '-'");
    expect(errorText(err)).toBe("credential name 'hola mundo' may use only letters, digits, '.', '_' and '-'");
    setLanguage('es');
    expect(errorText(err)).toBe("el nombre de la credencial 'hola mundo' solo puede usar letras sin acentos, dígitos, '.', '_' y '-'");
  });
});
