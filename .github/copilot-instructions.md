# Stickman Studio Project Instructions

## Project context

- This repository currently contains a README and `todo.md`.
- Treat `todo.md` as the canonical production specification. Do not silently change its visual, audio, duration, format, factual, or safety requirements.
- The repository is not yet implemented. Before building, inspect the existing files and package manifests; do not assume dependencies, frameworks, scripts, or directories.
- When the user requests `/stickman -<category>` or supplies a topic, prioritize producing the specified result over proposing optional alternatives.

## Implementation principles

- Build the application as an audio-first, programmable video production engine, not as a text-only or slideshow-based generator.
- Use the actual narration timeline as the master timeline. Generate and validate narration before producing final animation.
- Preserve deterministic rendering: use frame number or timeline time, fixed seeds, and stable character/environment state.
- Keep production stages and data explicit: research, claims, script, audio, alignment, storyboard, assets, timeline, render, metadata, and QC.
- Prefer small, typed, reusable modules and clear interfaces between the director, research, TTS, timeline, rendering, audio, caption, and export stages.
- Recommended tools from the specification are Next.js, Three.js or React Three Fiber, Remotion, FFmpeg, Blender when needed, and Python for analysis; adopt them only when a concrete implementation step requires them.

## Repository and dependency changes

- Use existing package-manager and framework conventions once they exist. Discover commands from `package.json`, task configuration, README files, and lockfiles instead of guessing.
- Do not add dependencies until the implementation requires them. Use the smallest dependency that solves the concrete need.
- Keep machine-readable state (for example storyboard, timeline, cues, and claims) separate from generated binary/media files.
- Organize generated output only under paths that match the repository's chosen production structure. Never claim a file exists unless it was written and verified.

## Stickman production requirements

- Target 1080 x 1920 (9:16), 30 FPS, and no more than 60 seconds; the preferred duration is 55-59.5 seconds.
- Output final video as H.264 MP4 with AAC audio at 48 kHz.
- Begin narration and visual action immediately. Use an immediate curiosity hook and no opening logo or unnecessary outro.
- Keep character identity consistent across shots. Use a permanent character ID and reusable rigs, expressions, poses, props, and motion clips.
- Use simplified expressive 2D or 2.5D characters inside detailed, spatial 3D environments.
- Every important spoken claim or research beat must have a corresponding visual event. Avoid disconnected AI-generated shots and static slides disguised as animation.
- Use approximately 20-35 purposeful shots for a 60-second video, with typical shot lengths of 1.5-3 seconds.
- Place character actions, camera moves, captions, and sound effects on the validated narration timeline using millisecond or frame-based timing.
- Generate word-level captions from the actual narration timestamps. Keep captions exact, readable, 1-3 words at a time, and outside important faces or demonstrations.

## Audio and factual accuracy

- Produce and measure the complete narration before final animation. Do not infer final duration solely from word count.
- Maintain separate narration, dialogue, music, ambience, foreground SFX, and transition stems where the production pipeline supports stems.
- Target approximately -14 LUFS and limit true peak to approximately -1 dBTP.
- Keep narration intelligible; use music ducking and avoid clipping, competing frequencies, or unnecessary silence.
- Research factual claims from credible sources and retain material claim/source records. Distinguish verified fact, disputed claims, and fictional dramatization.
- Never invent statistics, historical events, research findings, source citations, or licensed assets.
- Use original or properly licensed voices, music, sound effects, environments, props, and image/video assets.
- Do not imitate a reference creator's exact narrator, scripts, music, branding, or character identities.

## Quality and verification

- Verify changes with the smallest focused check first, then broader checks when relevant.
- For code changes, add or update focused tests for newly introduced behavior. Run the repository's configured test command and report exactly what passed or failed.
- Before delivering a rendered video, validate duration, 1080 x 1920 resolution, 30 FPS, opening impact, narration completion, continuity, captions, audio levels, framing, and asset rights.
- Ensure storyboard and timeline structures contain no overlap or unexplained gaps. Inspect output files rather than merely constructing predicted values.
- Repair failed checks before final export. Do not describe previews, renders, audio files, or MP4s as complete unless they exist and pass verification.

## Agent workflow

- Read the relevant section of `todo.md` before changing production behavior.
- Inspect existing code and conventions before choosing a design or command.
- Make surgical changes that preserve existing behavior.
- Keep one-time instructions in the request; add only repeated, project-specific decisions to this file.
- For blockers, provide achievable intermediate artifacts and a clearly labeled fallback. Do not fabricate completion.
