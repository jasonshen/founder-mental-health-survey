/**
 * Static support footer for the findings pages.
 *
 * These articles discuss depression, anxiety and suicidal-ideation screening,
 * so every one of them ends with somewhere to go. Distinct from
 * CrisisResourcesBlock, which is the in-survey interstitial and needs a
 * continue handler.
 *
 * The first two lines are US-only. When the UK/EU surveys land this should
 * take a region and switch the numbers with it.
 */
export default function SupportFooter() {
  return (
    <aside className="fnd-support">
      <p className="fnd-support-h">If any of this is live for you right now</p>
      <ul className="fnd-support-list">
        <li>
          <strong>988</strong> — call or text the Suicide &amp; Crisis Lifeline (US)
        </li>
        <li>
          <strong>741741</strong> — text <strong>HOME</strong> for Crisis Text Line (US)
        </li>
        <li>
          <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer">
            findahelpline.com
          </a>{" "}
          — international directory
        </li>
      </ul>
    </aside>
  );
}
