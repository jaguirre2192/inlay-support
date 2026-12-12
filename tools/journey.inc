<section class="journey" id="journey" aria-labelledby="journey-heading">
  <div class="shell journey-layout">
    <div class="journey-story">
      <h2 id="journey-heading">Five places. <br>One year.</h2>
      <p>Follow a sample journey from Portugal to Greece. Each stop leaves a mark on your atlas.</p>
      <div class="chapters" role="group" aria-label="Explore the journey" hidden>
        <button type="button" aria-pressed="true" aria-controls="folio">Passport</button>
        <button type="button" aria-pressed="false" aria-controls="award">Milestones</button>
        <button type="button" aria-pressed="false" aria-controls="reel">Year in Review</button>
      </div>
      <p class="chapter-caption">Each passport page pairs a country’s illustration with the date you first visited.</p>
    </div>
    <div class="journey-art">
      <div id="folio">
        <div class="leaves">
          <img src="/assets/collection/journey/PT.jpg" width="720" height="900" loading="lazy" alt="Portugal, February 2026. Blue and white tiles illustrate the first passport page.">
        </div>
        <div class="page-turn" hidden>
          <button type="button" aria-label="Previous passport page"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H5m6-6-6 6 6 6"/></svg></button>
          <span aria-live="polite" aria-atomic="true">Portugal · 1 of 5</span>
          <button type="button" aria-label="Next passport page"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15m-6-6 6 6-6 6"/></svg></button>
        </div>
      </div>
      <div id="award" hidden>
        <div class="certificate">
          <span class="seal" aria-hidden="true">5</span>
          <h3>Five countries</h3>
          <div class="flags" aria-hidden="true">
            <img src="/print/assets/flags/pt.svg" loading="lazy" alt="">
            <img src="/print/assets/flags/es.svg" loading="lazy" alt="">
            <img src="/print/assets/flags/ma.svg" loading="lazy" alt="">
            <img src="/print/assets/flags/it.svg" loading="lazy" alt="">
            <img src="/print/assets/flags/gr.svg" loading="lazy" alt="">
          </div>
          <p role="status">4 of 5 countries</p>
        </div>
        <button type="button" class="button">Mark Greece as visited</button>
      </div>
      <div id="reel" hidden>
        <video controls playsinline muted preload="none" width="720" height="1280" aria-label="Sample Year in Review" aria-describedby="film-summary">
          <source src="/assets/collection/journey/year.mp4" type="video/mp4">
        </video>
        <p id="film-summary" class="visually-hidden">A silent map fills in as the journey moves from Portugal in February to Spain in March, Morocco in May, Italy in August and Greece in October 2026.</p>
        <a href="/assets/collection/journey/year.mp4" download="Inlay-sample-2026.mp4">Download the sample film</a>
      </div>
    </div>
  </div>
</section>
