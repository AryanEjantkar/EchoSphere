# EchoSphere landing page design lock

The centered layout is locked. The user approved both images on 2026-12-15. The immutable PNGs in design/baselines were copied byte-for-byte from design/review. SHA-256 desktop aefc5da5f8972daad4fa4a1feaf386db87ccb784b7231971b50fd43dfa5f801d and mobile d58c71456d799c8e1da02d3725729485b4b2f454dd4ae777af071c68ca767b19. The original application checkpoint is 7e5d789. Do not use the older top-left landing treatment.

## Reference

The original PDF and MP4 in assests are immutable. The animation in public/brand.mp4 is byte-identical to the supplied video. Retain playback in the centered emblem with autoplay, muted audio, inline playback and looping, with public/logo.jpg as poster. Keep the 600 animated stars above the fixed galaxy artwork. The small explorer return button is exclusive to the explorer.

| Element | Desktop | Mobile through 750px |
| --- | --- | --- |
| Review viewport | 1360 × 820 | 390 × 844 |
| Main padding | clamp(26px, 5svh, 72px) 18px 28px | 62px 12px 26px |
| Emblem | clamp(180px, 23svh, 220px), 188.59px in review | clamp(120px, 35vw, 150px), 136.5px in review |
| EchoSphere h1 | Outfit 700, clamp(72px, 9.6svh, 96px) | Outfit 700, clamp(46px, 13vw, 68px) |
| Your Music. Your Universe. | Outfit 600, clamp(23px, 3.1svh, 30px) | Outfit 600, clamp(19px, 5.2vw, 24px) |
| Description | Outfit 400, 18px | Outfit 400, 16px |
| Top-right tools | 24px 4% padding | 16px padding |
| Source selector | 735px maximum, three columns, 12px gaps | Two columns, 8px gaps |

Center the square emblem above the centered heading. Preserve object-fit contain and the non-destructive radial edge mask (opaque through 87%, feathered to transparent at 100%). Use the existing 14px blurred blue and purple halo (#4375ff70 and #974cff60). The heading is white with 1.08 line height, −0.05em tracking, subtle #b399ff50 glow and 10px top / 6px bottom margins. Tagline colour is #d0bcff with −0.02em tracking and 7px lower margin. Description colour is #e1deef. Keep “Choose your music profiles to create your personal 3D universe.” verbatim. Use margin-free #050511 viewport edges. No MUSIC UNIVERSE eyebrow, icon or divider lines.

Keep sound and Explore demo at the top right. Keep six popular services visible by default, 22 searchable sources, More Music Platforms and local import. Retain Phase 1.5 provider icons. Landing branding rules belong to the landing section of app/style.css. WebGL rules belong in app/universe.css. Never target the landing header, main, title or selector with explorer rules. Test both routes before and after shared stylesheet changes.

## Verification and approval

Run the production server on port 3100. Use Node 24 and Playwright Chromium or set CHROME_PATH to a local Chrome executable. LANDING_URL may override the local test origin. Use a clean browser profile for each screenshot.

1. Run node verify-landing.mjs before for temporary comparison images in .preview/before. This does not authorize any design change.
2. Run node verify-landing.mjs review to generate design/review/desktop.png and mobile.png and compare them to the pre-change images. Do not regenerate pending review images without requesting fresh approval.
3. Obtain explicit user approval of both exact files. Only then copy those files unchanged into design/baselines, record their hashes and approval in this file, and commit the approved snapshot to Git.
4. Run node verify-landing.mjs before and after shared CSS or landing changes **without a mode argument** for the approved regression check. This default command fails closed if baselines are missing and never writes to the baseline directory.

The check verifies asset hashes, live video and star animation, heading order, logo sizing and centering, source counts, search, top-right controls and horizontal overflow. Video is paused at two seconds only for capture. Full-page dimensions must match. To tolerate moving stars, fewer than 0.9% of pixels may differ by more than 30 levels in any RGB channel. Inspect both images manually for small changes below that threshold.

