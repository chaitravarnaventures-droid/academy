# The Chanting Academy

Independent filmmaking education platform. This repository is the only development target. Existing NewBhakty is a read-only visual reference.

## Current milestone
Design system foundation. No backend, payment, DRM, authentication, or live student features implemented yet.

## Visual provenance
- src/studio-os/studio-os.css: source blob ca49f931f901b82382512eee05498ab268e9eb4c
- src/studio-os/aura.tsx: source blob 36c483b2fdd64c2ff197761f51368cbfaae9a67d
- src/studio-os/motion.tsx: source blob 7016f8b1e79539a3930c4226f85f0bd7c6befc4c

The shared stylesheet preserves the source cascade and its later workspace overrides. Theme and motion primitives are adapted independently. Academy storage keys must start with academy:. Verify actual rendered contrast and accessibility before release. Public course content, secrets and studio business logic must not be copied here.

## Infrastructure
Academy Supabase project: lkbvknfpaniyivmpiqhl. Academy Vercel project: academy under chaitravarna. No runtime dependency on existing studio infrastructure.

## Next milestones
Build application shell, theme provider, accessible dialogs, public pages, student and admin interfaces; implement RLS and auth; then verified commerce and DRM. No production launch before tests.
