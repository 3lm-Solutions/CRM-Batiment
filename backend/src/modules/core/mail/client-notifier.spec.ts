import { rendreModeleEmail } from './client-notifier.service';

describe('rendreModeleEmail', () => {
  it('replaces the variables and makes paragraphs', () => {
    const m = rendreModeleEmail(
      'Ticket {{2}}',
      'Bonjour {{1}},\n\nVotre ticket {{2}} est créé.\nMerci <3',
      ['Oumayma', 'SAV-1'],
    );
    expect(m.subject).toBe('Ticket SAV-1');
    expect(m.text).toBe('Bonjour Oumayma,\n\nVotre ticket SAV-1 est créé.\nMerci <3');
    expect(m.html).toContain('<p>Bonjour Oumayma,</p>');
    expect(m.html).toContain('Votre ticket SAV-1 est créé.<br>Merci &lt;3');
  });
  it('leaves unknown variables empty', () => {
    expect(rendreModeleEmail('A {{ 3 }}', 'x', ['a']).subject).toBe('A');
  });
});
