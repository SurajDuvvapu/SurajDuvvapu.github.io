# Content review: items for the owner to confirm

These items were flagged rather than changed silently. Nothing here is a known error. Each is a statement or asset that only you can vouch for.

## Claims used in the new animations

Every figure in the stories was taken from the site's existing write-ups:

- **Undertray (homepage).** 12.36 → 9.70 lb; the higher full-car points score; the 8.5–12.5 in venturi sweep with its 11.24 in optimum; the 5° diffuser limit; the short inlet; the full and partial strakes; five pieces instead of three to shorten re-taping.
  - Please confirm you are happy with "the car's largest downforce producer" as the opening line. Your page says "the single largest downforce producer on the car".
- **Crimping tool (Collins).** Hammer and punches before; the rail around the actuator diameter; the screw drive; the snap-fit tip; 8+ prototypes in NX with GD&T, 3D printed, then CNC milled in house; −70% for that one step only.
  - The **layout** of the 3D model (screw behind a carriage, punch tip on the far end plate) is my inference from the description. It is labeled as such on the page. If the real tool is arranged very differently, for example a radial punch rather than an axial one, tell me and I'll rework the model so it doesn't mislead anyone who knows the tool.
- **Automation cell (Tesla).** Only the component types named on your page: gantries, end-of-arm tooling, conveyors, FEA for weight, sizing and inertia versus speed, timing diagrams, 20+ of 60+ released, 60+ drawings.
  - The cell, its layout and the timing lanes are generic and labeled.
  - Please confirm this level of description is fine under your Tesla confidentiality obligations.
- **CT segmentation (Baur).** The patch, batch and augmentation settings, and "roughly 98% accuracy on the CMC laminate scans in this study", repeat the page.
  - Worth confirming how that 98% was measured (pixel accuracy against your hand labels? on held-out slices?). Recruiters with ML backgrounds may ask, and a short note on the method would make the figure stronger.

## Attribution and scope (carried over from the last review)

1. **Formula SAE team versus individual results.** CL−CD (−5.62 → −10.17) and the points gains came from team simulation tools. The page says "the team's full-vehicle points simulation". Please make sure every result you cite as your own was your study.
2. **Controls projects (AE 353, AE 370).** Course projects often supply simulator infrastructure. Check that each page separates what was provided from what you built.
3. **Collins and Tesla images.** `assets/collins/rat-test-stand.jpg` and the two `assets/tesla/` stand-ins are representative stock-style images. Confirm you have the right to use them, or replace them. The 3D scenes now carry those stories, so removing the images would lose little.
4. **No crimping-tool photo.** If Collins allows it, one photo of the real tool would outweigh any model.
5. **No resume.** Adding `assets/resume.pdf` would let the site link to it.
6. **Untracked brief files.** `claude_scroll_animation_prompt.md` and `claude_portfolio_refinement.md` sit in the repo root, uncommitted. They would be public if committed. Move or delete them, or add them to `.gitignore`.

## From the work-section refinement

7. **Tesla dates.** The brief describes the Tesla page as showing "July – December 2026" marked *Tentative*. The live pages show "July – December 2026" with no "Tentative" label, both on the card and on the detail page. That wording was removed in an earlier revision, so I have not changed the dates or re-added the label. Since it is now late December 2026, please confirm the internship is complete and the dates are final. If not, tell me the wording you want.
8. **Logo use.** The Tesla and Collins Aerospace logos come from files already in the repo and are shown only to identify your employers. Some companies restrict logo use on personal sites. If either employer's brand guidelines object, the logos can be removed in one place in the generator.
9. **Outcome wording, reworded for clarity only, no figures changed:**
   - **Tesla.** The metrics now read 20+ parts and assemblies released to production, 60+ parts and assemblies contributed to overall, and 60+ engineering drawings created or contributed to, each shown once. The sentence below them now only notes that the visuals are illustrative or representative.
   - **Collins.** The shadowboard panel now says "Half the design time per board" (300+ appears once, in the counts row). The closing paragraph keeps the non-metric details (Paint and Wire layouts, the RTLS heatmap, report books across 300+ units, on-time delivery support) without repeating the figures above it.
   - **Collins card.** The card now leads with "70% less time for the C-17 crimping step", and "100+ shipped units" moved to the detail page only, to keep both cards the same height.

## From the showcase update

- **Tesla dates.** The site says July – December 2026. Confirm the end date.
- **Nosecone weight.** The page says the target was no more than the previous 1 lb part, but the final part is 1.242 lb. Consider a sentence explaining the trade.
- **Greenhouse project.** The CAD model is described as done and the CFD as in progress. Confirm both.

Confirmed by the owner on 2026-12-21: the tray and oven sequence may be shown, and the undertray efficiency gain came from the nosecone and damper redesign directing cleaner airflow to it. The placeholder team and research group links were removed at the owner's request.
