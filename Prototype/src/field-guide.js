const valley = 'assets/seronera-valley.jpg';
const zebra = 'assets/families/plains-zebra';
const escapeText = text => String(text).replace(/[&<>"']/g, character =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);

export function welcomeCard() {
  return `<section class="field-welcome">
    <figure class="field-welcome-landscape">
      <img src="${valley}" alt="Zebras and giraffes beside the river in Seronera Valley">
      <figcaption>Seronera Valley</figcaption>
    </figure>
    <div class="field-welcome-content">
      <h2>Welcome to Serengeti</h2>
      <p>Make time for what matters. Each focus session helps a calf grow in the Reserve.</p>
      <form data-form="quick"><button class="field-primary">Start 10-minute focus</button></form>
      <button type="button" class="field-text-button" data-action="field-tour">Take the field tour</button>
    </div>
  </section>`;
}

const prompts = [
  'What are you focusing on?',
  'How long would you like to focus?',
  'See what your focus grows',
];

export function fieldTourPage({ step, intention, minutes }) {
  const steps = [
    () => `<img class="field-tour-image" src="assets/ranger.png" alt="">
      <label for="field-intention">Name this session <span class="field-optional">(optional)</span></label>
      <input id="field-intention" name="intention" maxlength="60" placeholder="e.g. Read chapter three" value="${escapeText(intention)}">`,
    () => `<fieldset class="field-lengths"><legend class="field-visually-hidden">Focus duration</legend>
      ${[[10, 'A short start'], [25, 'A steady session'], [45, 'Time to go deeper']].map(([value, hint]) =>
        `<label class="field-length">
          <input type="radio" name="minutes" value="${value}" ${value === minutes ? 'checked' : ''}>
          <span><strong>${value} minutes</strong><small>${hint}</small></span>
        </label>`).join('')}
      </fieldset>`,
    () => `<figure class="field-growth" aria-label="Three stages of a Serengeti zebra’s growth">
      ${[['Calf', '01-baby'], ['Juvenile', '04-teenager'], ['Adult', '05-mom']].map(([stage, file]) =>
        `<div><img src="${zebra}/${file}.png" alt=""><span>${stage}</span></div>`).join('')}
      </figure>
      <p>Focus time is saved in History and helps your calf grow. You can meet and name your calf after your first session.</p>`,
  ];
  return `<article class="field-tour">
    <header class="field-tour-toolbar">
      ${step > 0 ? '<button type="button" class="field-text-button" data-action="field-back">Back</button>' : '<span>Field tour</span>'}
      <button type="button" class="field-text-button field-x" data-action="field-close" aria-label="Close tour" title="Close tour"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    </header>
    <progress class="field-tour-progress" value="${step + 1}" max="${steps.length}" aria-label="Field tour progress"></progress>
    <h1 tabindex="-1">${prompts[step]}</h1>
    <form data-form="field-tour">
      ${steps[step]()}
      <button class="field-primary">${step === steps.length - 1 ? `Start ${minutes}-minute focus` : 'Continue'}</button>
    </form>
  </article>`;
}

export function timerLandscape({ ranger, animal, region, companion }) {
  return `<figure class="field-timer-landscape">
    <img class="field-timer-valley" src="${valley}" alt="">
    <img class="field-timer-calf" src="${animal}" alt="">
    <img class="field-timer-ranger" src="${ranger}" alt="">
    <figcaption>
      <strong>${escapeText(region)}</strong>
      ${companion ? `<span>${escapeText(companion)}</span>` : ''}
    </figcaption>
  </figure>`;
}
