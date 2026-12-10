import type { ReactNode } from "react";

/**
 * All site copy, links, and project data. Editing content (adding a project,
 * changing the email, rewording a section) should only ever touch this file.
 *
 * Project descriptions are distilled from the Obsidian vault notes
 * (Projects/Featured Projects + Projects/Call Me Merlin).
 */

export interface ProjectVideo {
  type: "youtube" | "vimeo" | "slides";
  id: string;
}

export interface ProjectImage {
  src: string;
  caption: string;
}

export interface ProjectSection {
  heading: string;
  body: ReactNode;
  /** Single figure under the section body. */
  image?: ProjectImage;
  /** Two-or-more figures laid out side by side (e.g. a character lineup). */
  images?: ProjectImage[];
}

export interface Project {
  slug: string;
  title: string;
  tag: string;
  blurb: string;
  /**
   * Featured projects render as full cards under "Selected Work"; everything
   * else collapses into the compact archive list below them.
   */
  featured?: boolean;
  /** Card/detail cover image; omit to use a gradient placeholder card. */
  cover?: string;
  video?: ProjectVideo;
  /** Prominent live-demo CTA rendered between the hero and the sections. */
  demo?: { url: string; label?: string; note?: string };
  meta: { label: string; value: string }[];
  sections: ProjectSection[];
}

export const projects: Project[] = [
  {
    slug: "wildfiretwinla",
    featured: true,
    title: "WildfireTwinLA",
    tag: "Digital Twin · GPU Simulation · Dual-Use Hackathon · 2026",
    blurb:
      "A browser-based 3D digital twin of the hills around San Clemente that replays the Norte Fire from public satellite data, simulates its spread on the GPU, and decides which homes to call first.",
    cover: "/projects/wildfiretwinla/cover.jpg",
    video: { type: "youtube", id: "epe-jNK4YTc" },
    demo: {
      url: "https://wildfiretwinla.vercel.app/",
      label: "Launch live demo",
      note: "Best on desktop · runs entirely in your browser · residents and calls are simulated",
    },
    meta: [
      {
        label: "Team",
        value: "Qinchuan Zhang (3D, GPU simulation, emergency contact) · Tia (data and backend) · Lucia Sun (planning algorithms)",
      },
      { label: "Type", value: "Hackathon · Disaster resilience · Dual use" },
      { label: "Event", value: "The Dual-Use Hackathon · InnovateLA × USC Viterbi · LA Tech Week · Oct 16–18, 2026" },
      {
        label: "Stack",
        value: "Three.js · WebGL2 GLSL · TypeScript · Web Workers · FastAPI · NASA FIRMS · NOAA HRRR · WindNinja · LANDFIRE · Vercel",
      },
      { label: "Code", value: "github.com/ZQC8848/WildfireTwinLA" },
      { label: "Date", value: "Oct 2026" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            On October 16, 2026 the Norte Fire burned 570 acres between San
            Clemente and San Juan Capistrano while we were at the hackathon.
            WildfireTwinLA rebuilds 164 km² of that terrain in the browser,
            with 50,000 buildings, real fuels and terrain-adjusted wind, and
            replays the fire from public data. The same map works on an
            ordinary day, when planners compare fuel treatments, and during
            a fire, when it turns the projected spread into an outreach queue:
            who to call first, what happens when nobody answers, and who asked
            for help.
          </>
        ),
        image: {
          src: "/projects/wildfiretwinla/twin.jpg",
          caption: "The whole digital twin from over the ocean, with the Norte Fire burning inland",
        },
      },
      {
        heading: "Replaying a real fire",
        body: (
          <>
            The Respond view replays the fire from the NIFC ignition records,
            the NASA FIRMS VIIRS satellite passes and archived NOAA HRRR wind.
            At each satellite pass the model is scored before the detections
            are assimilated: how many hotspot pixels it had already reached,
            and how much of its fire sits near a detection. After the first
            day the replay fast-forwards through the official updates. The
            crews&apos; knockdown stops the model spread, the first satellite
            pass with no heat puts the model flames out, and CAL FIRE
            containment, lifted evacuation orders and the NIFC perimeter
            follow.
          </>
        ),
        image: {
          src: "/projects/wildfiretwinla/respond.jpg",
          caption: "Respond mode: satellite hotspots against the model fire, with the emergency contact dock",
        },
      },
      {
        heading: "Fire spread on the GPU",
        body: (
          <>
            I wrote the spread model as a cellular automaton in GLSL: 25 m
            cells on a 512² grid, each step one fullscreen pass. Spread depends
            on terrain-adjusted wind, slope, fuel and dryness, and embers are
            sampled upwind. Short-lived grass embers burn out in the air, while
            rare lofted ones can start a spot fire kilometres away, as the
            Norte Fire did. A CPU reference uses the same integer hash for its
            random numbers and matches the GPU cell for cell. The same shader
            runs 64 perturbed members at once for an 8-hour forecast of burn
            probability and arrival time.
          </>
        ),
        images: [
          {
            src: "/projects/wildfiretwinla/wind.jpg",
            caption: "NOAA HRRR wind bent by the terrain (WindNinja) over the active fire edge",
          },
          {
            src: "/projects/wildfiretwinla/forecast.jpg",
            caption: "64-run forecast: chance of burning and median arrival lines per community",
          },
        ],
      },
      {
        heading: "A 3D model you can walk through",
        body: (
          <>
            Buildings, trees and power lines are instanced models placed from
            OpenStreetMap footprints and LANDFIRE fuels, and they read the
            simulation state directly on the GPU: trees ignite and char, roofs
            catch fire, and burned houses glow with embers. Level of detail
            keeps the whole region interactive in the browser.
          </>
        ),
        images: [
          {
            src: "/projects/wildfiretwinla/embers.jpg",
            caption: "Burning trees and charred ground at the fire edge",
          },
          {
            src: "/projects/wildfiretwinla/neighborhood.jpg",
            caption: "An untouched neighbourhood: tile roofs, craftsman and modern houses",
          },
        ],
      },
      {
        heading: "Who to call first",
        body: (
          <>
            A warning sent is not a person reached. The emergency contact
            system calls the homes nearest the fire first on six lines and
            texts everyone nearby. Unanswered calls are retried, then followed
            by a text; residents who ask for help stay on the map. Roof markers
            and a screen-space outline tie every line in the dock to the house
            being called. Without a backend the dispatcher runs in a Web Worker,
            so the public demo works entirely in the browser. All residents and
            phone numbers are fictional.
          </>
        ),
        images: [
          {
            src: "/projects/wildfiretwinla/calls.jpg",
            caption: "Homes being called, outlined on the map, next to the six call lines",
          },
          {
            src: "/projects/wildfiretwinla/help.jpg",
            caption: "Homes that asked for help stay outlined while the fire reaches the block",
          },
        ],
      },
      {
        heading: "Preparing before the fire",
        body: (
          <>
            In Plan mode you paint fuel breaks, prescribed burns, thinning or
            home hardening onto the terrain, set a test fire, and compare your
            plan with a greedy planner and a min-cut baseline under the same
            ignition and wind, five simulation runs each. Differences inside
            run-to-run noise are shown as noise, not as homes saved.
          </>
        ),
        image: {
          src: "/projects/wildfiretwinla/plan.jpg",
          caption: "A fuel break drawn downwind of the Norte ignition",
        },
      },
    ],
  },
  {
    slug: "paradise",
    featured: true,
    title: "Paradise",
    tag: "WebXR · Real-Time Generative Video · 2026",
    blurb:
      "Two 360° worlds in one WebXR page: a panorama generated live around you, and a Bosch painting you can walk through time.",
    cover: "/projects/paradise/cover.jpg",
    demo: {
      url: "https://paradise-hillside.vercel.app/",
      label: "Open Paradise",
      note: "Works in a desktop browser and in a WebXR headset · the public build plays clips recorded from the model, not the live stream",
    },
    meta: [
      { label: "Team", value: "Qinchuan Zhang · Zoe" },
      {
        label: "Role",
        value: "Real-time pipeline · WebXR · tooling",
      },
      { label: "Event", value: "Visko · Living Worlds track · Nov 14–15, 2026" },
      {
        label: "Stack",
        value: "three.js · WebXR · Orbis on Reactor · World Labs Marble · WebRTC",
      },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            You stand still and the world around you changes. In{" "}
            <em>The Living Hillside</em>, a real-time video model streams the
            whole surrounding view: a button, or a sentence of your own, turns
            the hill into snow under a ringed planet or brings asteroids down
            on it. <em>The Garden of Consequences</em> is the storytelling
            side: Bosch&apos;s <em>Garden of Earthly Delights</em> as a painted
            world, where holding a pinch reveals another reading of the same
            place. Both run in one page, on one renderer and one VR session. I
            built the real-time pipeline, the WebXR layer and the tooling; Zoe
            did the art direction, the storytelling and the Garden.
          </>
        ),
        image: {
          src: "/projects/paradise/hillside-live.jpg",
          caption: "The Living Hillside, live: aurora over a ringed planet",
        },
      },
      {
        heading: "A 360° world from a 16:9 video model",
        body: (
          <>
            Orbis generates ordinary 16:9 video at 832×480, delivered at
            2560×1440, and has no notion of a panorama. So a 2:1
            equirectangular panorama from Marble is squeezed into 16:9 and
            given to the model as its reference; every frame it returns is
            still a squashed panorama, and a fragment shader maps view
            direction back to longitude and latitude to stretch it over a
            sphere. The sphere is head-locked at infinity (translation dropped
            from the view matrix, depth pinned to the far plane), the seam
            behind you is hidden by a 3% mirrored cross-blend, and the poles
            fade into colours re-measured from the live frame twice a second.
            Pointing at the sky sends a ring that refracts the picture.
          </>
        ),
      },
      {
        heading: "Keeping a generative model on a fixed layout",
        body: (
          <>
            A place is exactly the part a video model wants to change. The
            layout holds for 25 to 70 seconds however the prompt is written,
            so drift is managed rather than prevented. Each scene has its own
            reference image, and a scene change is a re-anchor (reset, new
            reference, new prompt, start) instead of a prompt edit. On one
            session that costs about nine seconds of frozen frame, so two
            sessions run in relay: the next one warms up for about eight
            seconds in the background and takes over with a three-second
            cross-fade, with no frozen frame. A custom sentence goes to an
            image model that paints the new reference and a text model that
            writes what moves and what stays, and fades in after 10 to 12
            seconds.
          </>
        ),
      },
      {
        heading: "The Garden and the public build",
        body: (
          <>
            The Garden packs two panoramas into one 2048×2048 video at 30 fps,
            so one decoder serves both readings of the place and the reveal is
            a shader mask under your hand. Switching between the two
            experiences takes 1.2 to 2 seconds without leaving the headset.
            API keys stay on a dev server that hands the browser short-lived,
            single-model tokens. The live hillside therefore needs an operator;
            the public build plays clips recorded from the model, looped with
            the same cross-fade.
          </>
        ),
        image: {
          src: "/projects/paradise/garden-reveal.jpg",
          caption: "The Garden of Consequences: the reveal under the ray",
        },
      },
    ],
  },
  {
    slug: "maliang",
    featured: true,
    title: "Maliang 马良",
    tag: "GenAI · VR · Tripothon · 2026",
    blurb:
      "A VR ritual inspired by the Chinese tale of the magic brush: paint on a scroll, stamp a seal, set it on fire, and your drawing comes alive as a 3D creature or a whole world.",
    cover: "/projects/maliang/cover.jpg",
    video: { type: "youtube", id: "YE6LRV4GBCA" },
    meta: [
      { label: "Team", value: "Qinchuan Zhang · Solo" },
      { label: "Type", value: "Hackathon · GenAI × VR" },
      { label: "Event", value: "Tripothon Demo Day · San Francisco · Oct 8, 2026" },
      {
        label: "Stack",
        value: "Unity 6 · OpenXR · PICO · Tripo AI · World Labs · GPT Image · ElevenLabs",
      },
      { label: "Date", value: "Oct 2026 · built in 2 days" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            Maliang is a boy from a Chinese folk tale whose magic brush made
            everything he painted real. This project turns that tale into a VR
            ritual. You sit at a scholar&apos;s desk on a lotus throne above
            the clouds, paint on a scroll with a calligraphy brush, press a
            seal onto it, and hold a candle to the paper. When the last ember
            fades, your drawing steps out of the ashes: a rigged, animated 3D
            creature with its own voice, or an entire Gaussian splat world that
            blooms around your desk.
          </>
        ),
      },
      {
        heading: "A cat, from ink to life",
        body: (
          <>
            Every summon follows the same ritual. The sealed painting floats in
            front of you, the candle sets it alight, and when the paper burns
            away the result appears exactly where the scroll was floating. This
            cat lands on the desk, plays its animation and meows.
          </>
        ),
        image: {
          src: "/projects/maliang/reveal-cat.png",
          caption: "Wu seal: the painted cat burns away and a rigged, animated Tripo cat steps out (burn sped up)",
        },
      },
      {
        heading: "Any object",
        body: (
          <>
            Anything GPT can recognise can be summoned. Living things are rigged
            and animated; still objects like this watermelon arrive as detailed
            PBR models you can pick up and turn in your hands.
          </>
        ),
        image: {
          src: "/projects/maliang/reveal-watermelon.png",
          caption: "Wu seal: a painted watermelon becomes a Tripo 3D watermelon (burn sped up)",
        },
      },
      {
        heading: "Or a whole world",
        body: (
          <>
            With the Jing seal, the painting becomes the place you stand in. A
            few strokes of hills and a tree grow into a World Labs meadow that
            unfolds around the lotus throne, with its own ambient sound.
          </>
        ),
        image: {
          src: "/projects/maliang/reveal-world.png",
          caption: "Jing seal: a painted meadow becomes a Gaussian splat world around the desk (burn sped up)",
        },
      },
      {
        heading: "The burning is the loading bar",
        body: (
          <>
            Generation takes time, so the waiting became the ritual. Once
            stamped, the scroll rises and floats in front of you. GPT reads the
            drawing and decides whether it is recognisable and what to make;
            GPT Image redraws it as a clean reference; Tripo or World Labs
            builds it while ElevenLabs creates its sound. The fire waits for
            the AI&apos;s verdict, then follows the real generation progress
            to the end. A scribble the brush cannot understand simply
            crumbles to ash.
          </>
        ),
        image: {
          src: "/projects/maliang/pipeline.jpg",
          caption: "The summoning pipeline, from the stamped seal to an object or a world",
        },
      },
      {
        heading: "Painting with a real brush",
        body: (
          <>
            The brush is a physical tool, not a pointer. Press it deeper into
            the paper and the stroke gets bolder; the bristles bend with the
            motion and the controller&apos;s haptics let you feel the paper.
            Dip it into one of ten traditional pigments to change colour, and
            undo up to twenty strokes until the seal goes down. Once stamped,
            the painting is final.
          </>
        ),
        image: {
          src: "/projects/maliang/paint.jpg",
          caption: "Painting a dog on the scroll with the calligraphy brush",
        },
      },
      {
        heading: "Two seals, two kinds of magic",
        body: (
          <>
            The seal decides what the painting becomes. The bronze Wu (物)
            seal, carved with the Tripo logo, summons an object: Tripo AI turns
            the drawing into a 3D model, then rigs and animates it. The jade
            Jing (境) seal, carved with the World Labs logo, summons a place:
            World Labs&apos; Marble grows a full Gaussian splat world around
            the lotus throne, with an ElevenLabs ambience to match. The seals
            themselves, the lotus throne, the candle stand and the inkstone are
            all Tripo generated props.
          </>
        ),
        image: {
          src: "/projects/maliang/seals.jpg",
          caption: "The jade Jing seal (World Labs) and the bronze Wu seal (Tripo)",
        },
      },
      {
        heading: "Kept in the drawers",
        body: (
          <>
            Every work is rolled up and kept in the desk drawers with its seal
            on a paper tag. Lay one on the desk and burn it again to relive it,
            or burn the sky scroll to clear a world and return to the clouds.
            Bundled works and a keyword fallback keep the experience complete
            even offline.
          </>
        ),
      },
      {
        heading: "A world around the throne",
        body: (
          <>
            A Jing scroll never teleports you away. The desk stays where it is
            and the generated world unfolds around the lotus throne, scaled
            and grounded to the platform, while the fire and embers still draw
            in front of the splats.
          </>
        ),
        image: {
          src: "/projects/maliang/world.jpg",
          caption: "A World Labs meadow around the desk: player view, side and outside",
        },
      },
      {
        heading: "Built solo in two days with an AI agent",
        body: (
          <>
            I built Maliang alone in two days, developing on a PICO headset,
            with Claude Opus 5.5 working in the Unity editor through Unity MCP.
            The agent wrote and debugged the code, ran every step in play mode,
            and even recorded the demo footage, which left me free to focus on
            the experience and the design decisions.
          </>
        ),
      },
      {
        heading: "Culture is not a free pass",
        body: (
          <>
            Maliang borrows a lot from Chinese tradition: the tale, the ink,
            the seals, the scroll. But I believe culture, or any message a
            project wants to promote, can never excuse bad interaction. Bad is
            bad, good is good. My test was simple: strip out every cultural
            element, and the loop of painting, stamping, burning and watching
            it come alive should still be worth playing. Great interaction is
            what makes people who know nothing about a culture curious to learn
            more; bad interaction only gives them another reason to walk away.
          </>
        ),
      },
    ],
  },
  {
    slug: "syncscape",
    featured: true,
    title: "SyncScape",
    tag: "Winner · Gaussian Splat · HCI · 2026",
    blurb:
      "Aligning AI-generated virtual rooms with physical space in MR — walk freely, no motion sickness.",
    cover: "/projects/syncscape.png",
    video: { type: "vimeo", id: "1168772748" },
    meta: [
      { label: "Team", value: "Qinchuan Zhang · Weibo Xu" },
      { label: "Type", value: "Research · XR" },
      { label: "Award", value: "Winner · Worlds in Action Hack [01-SF]" },
      { label: "Stack", value: "Quest 3 · Unity MRUK · WorldLabs · Open3D" },
      { label: "Date", value: "2026" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            SyncScape is an application framework that seamlessly bridges the
            virtual and real worlds in Mixed Reality. The system reconstructs
            the user&apos;s physical room as a stylized virtual environment
            inside the headset while maintaining spatial congruence between
            virtual and real objects — users can walk freely without colliding
            with physical obstacles, and because visual movement stays
            consistent with physical motion, vestibular–visual conflict and
            motion sickness are significantly reduced.
          </>
        ),
      },
      {
        heading: "How it works",
        body: (
          <>
            The room is captured with Quest 3&apos;s spatial scanning, then
            semantically abstracted in Unity: MRUK effect meshes cover every
            real object&apos;s bounding box with uniform white material,
            keeping geometry but stripping semantics. A panoramic capture of
            this abstract layout is sent to the WorldLabs model with a text
            prompt, which generates a stylized Gaussian Splatting room that
            preserves the identical spatial layout.
          </>
        ),
        image: {
          src: "/projects/syncscape-pano.png",
          caption: "Panoramic input of the abstracted room layout",
        },
      },
      {
        heading: "Automatic alignment",
        body: (
          <>
            Point clouds are sampled from both the real-world bounding-box
            surfaces and the AI-generated splat scene, and a rigid
            transformation is computed with Open3D to register the virtual
            room against the physical environment. A hand-tracked refinement
            pass follows: single-hand pinch translates the room, bimanual
            pinch adjusts rotation and scale, with scene opacity dropped to
            30% for precise visual registration.
          </>
        ),
        image: {
          src: "/projects/syncscape-align.png",
          caption: "Point cloud alignment between real and generated scenes",
        },
      },
      {
        heading: "Current research",
        body: (
          <>
            Uniform surface sampling biases alignment because generated scenes
            are noisy in occluded regions and drift far from the capture
            camera. Ongoing work replaces it with camera-centric 360° ray
            sampling plus distance/occlusion-weighted matching, panoramic
            feature matching, and semantic color-coding of the model input.
            Next steps: Vision Pro support, dynamic object representation,
            outdoor scenes, and user studies for gaming, education, and
            therapy.
          </>
        ),
        image: {
          src: "/projects/syncscape-preview.png",
          caption: "Alignment preview — yellow: source, cyan: target",
        },
      },
    ],
  },
  {
    slug: "4dgs-world-lab",
    featured: true,
    title: "4DGS World Lab",
    tag: "GenAI · 4DGS · 2026",
    blurb:
      "An AI-generated panoramic video lifted frame-by-frame into Gaussian splats — a dynamic 3D world you can fly through in the browser.",
    cover: "/projects/4dgs-world-lab.jpg",
    video: { type: "youtube", id: "AoWj9Hvs0N4" },
    demo: {
      url: "https://4dgsworldlab.vercel.app/",
      label: "Launch live demo",
      note: "Best on desktop · playback tiers adapt to your device",
    },
    meta: [
      { label: "Team", value: "Qinchuan Zhang · Wanhe Jiang" },
      { label: "Type", value: "Research · GenAI × 3D" },
      { label: "Stack", value: "Seedance 2 · Marble 1.1 API · Three.js · Spark" },
      { label: "Live", value: "4dgsworldlab.vercel.app" },
      { label: "Date", value: "Jul 2026" },
    ],
    sections: [
      {
        heading:
          "Turning AI Video into a Walkable 4D World: A Seedance × World Labs Pipeline",
        body: (
          <>
            3D Gaussian Splatting gives us photoreal, explorable scenes, but
            they are frozen in time. Video models give us motion, but trap it
            on a flat screen. This project connects the two: generate a
            panoramic video with Seedance 2, extract every frame, lift each
            frame into a 3D Gaussian splat with World Labs&apos; Marble, then
            play the splats back frame by frame — producing a &quot;4DGS&quot;
            effect: a dynamic 3D world you can look and move around in while
            it animates, with no training involved. The pipeline sounds
            simple, but almost every step fails in a non-obvious way if done
            naively — each stage below exists to route around one of those
            failures.
          </>
        ),
      },
      {
        heading: "Step 1 — The first panorama: why not just ask for one?",
        body: (
          <>
            Everything starts from a single equirectangular panorama that
            seeds the whole scene, and the two obvious approaches both fail.
            Asking Seedance 2 to generate a panoramic video directly
            doesn&apos;t work: panoramic footage is a tiny fraction of any
            video model&apos;s training data, and the output drifts away from
            a valid equirectangular projection almost immediately. Asking GPT
            Image 2 for a panorama produces images that look panoramic but
            aren&apos;t — the left and right edges don&apos;t wrap seamlessly,
            and objects show severe distortion in a 360° viewer. My read is
            that this is a training-data problem, not a prompting problem.
            What worked is World Labs&apos; Marble: it is built around spatial
            3D generation, and its panoramas are properly wrap-consistent. So
            the first frame comes from Marble.
          </>
        ),
      },
      {
        heading: "Step 2 — Constraining the video with a matching last frame",
        body: (
          <>
            Since Seedance can&apos;t be trusted to stay panoramic over 5
            seconds on its own, I constrain it from both ends: give it a first
            frame and a last frame with the same layout, and let it
            interpolate the motion between them. The catch is that Marble
            can&apos;t generate the last frame — it has no conversation or
            context understanding, so you can&apos;t tell it &quot;same scene,
            but changed like this.&quot; The two keyframes therefore come from
            different models, each chosen for what it&apos;s good at: Marble
            for the geometrically correct first frame, GPT Image 2 for the
            last — it can understand &quot;take this exact image and change X
            while keeping the layout&quot; precisely because it has the
            multimodal context understanding Marble lacks. Its projection
            flaws matter less here, since the first frame anchors the geometry
            and Seedance interpolates toward the edit.
          </>
        ),
        images: [
          {
            src: "/projects/4dgs-world-lab.jpg",
            caption: "First frame — Marble-generated panorama",
          },
          {
            src: "/projects/4dgs-world-lab-last.jpg",
            caption: "Last frame — GPT Image 2 edit, same layout",
          },
        ],
      },
      {
        heading: "Step 3 — The aspect-ratio squeeze",
        body: (
          <>
            Equirectangular panoramas are 2:1, and Seedance 2 doesn&apos;t
            support 2:1 input or output. Cropping to 16:9 would destroy the
            layout — you&apos;d lose part of the 360° sphere. The fix is
            low-tech but effective: squash, don&apos;t crop. Both keyframes
            are resized from 2:1 to 16:9 by compressing the long edge, so the
            layout survives horizontally squeezed. Seedance takes the squeezed
            keyframes plus a prompt describing the scene change and returns a
            16:9 &quot;panoramic&quot; video, which is then stretched back to
            2:1. The round trip costs some horizontal resolution, but the
            equirectangular structure — the thing that actually matters —
            survives intact.
          </>
        ),
      },
      {
        heading: "Step 4 — 120 frames, 120 splats: via API, not UI",
        body: (
          <>
            The video is 5 seconds at 24 fps: 120 frames. Reconstructing them
            one at a time in Marble Studio would take forever, so this stage
            runs entirely through the Marble 1.1 API — extract every frame,
            submit each as a panorama-to-splat generation job, download 120
            .spz splat files. One knob matters here: fixing the random seed
            across all 120 generations. Each frame is reconstructed
            independently — the model has no idea frame 47 should agree with
            frame 46 — so a fixed seed is the only consistency lever
            available. It helps, with limits (see below).
          </>
        ),
      },
      {
        heading: "Web playback",
        body: (
          <>
            The result plays back in a Three.js viewer built on Spark,
            swapping which splat is mounted in the scene graph each tick — 24
            splat switches per second at full quality, with WASD fly controls.
            Because shipping 120 splats means ~864 MB of downloads, the viewer
            defaults to a sparse 6-frame preview (~43 MB) covering the same
            5-second timeline, and lets users opt into 24/60/120-frame tiers
            — each labeled with its size, a download-time estimate from
            measured bandwidth, and a hardware recommendation. Device
            detection locks the heavy tiers on phones and standalone
            headsets, with a manual unlock for anyone who wants to gamble.
          </>
        ),
        image: {
          src: "/projects/4dgs-world-lab-viewer.jpg",
          caption: "A generated frame rendered as a splat in the web viewer",
        },
      },
      {
        heading: "Honest drawbacks",
        body: (
          <>
            Two problems remain, and both are fundamental to independent
            per-frame reconstruction. Performance: playing 4DGS as 120
            discrete splats is brute force — every switch remounts a
            500k-splat mesh and triggers a re-sort, and memory holds the whole
            sequence. This is a flipbook of 3D scenes, with a flipbook&apos;s
            costs, not a true 4DGS representation with a shared canonical
            space. Temporal consistency: even with a fixed seed, each splat is
            generated independently, so geometry that should be static
            shimmers locally between frames — surfaces breathe, thin
            structures flicker. Both point at the same future fix:
            reconstruction that is temporally aware, either true 4DGS training
            across the sequence or per-frame generation conditioned on the
            previous frame&apos;s splat.
          </>
        ),
      },
      {
        heading: "Takeaway",
        body: (
          <>
            No single model can do this today. Marble can&apos;t animate,
            Seedance can&apos;t do panoramas unaided, GPT Image 2 can&apos;t
            do valid projections. But each one is excellent at exactly the
            thing the others can&apos;t do — and a pipeline that squeezes an
            aspect ratio here and fixes a seed there is enough to get a
            generated, animated, explorable 3D world running in a browser
            tab.
          </>
        ),
      },
    ],
  },
  {
    slug: "snapfit",
    featured: true,
    title: "SnapFit",
    tag: "Winner · GenAI · WebXR · Agents · 2026",
    blurb:
      "Snap a photo of any furniture and get an interactive 3D assembly guide — AI segments the parts, plans the steps, and coaches you through building it in MR.",
    cover: "/projects/snapfit.png",
    video: { type: "youtube", id: "-FzyaBe4YSA" },
    meta: [
      { label: "Team", value: "Qinchuan Zhang · Solo" },
      { label: "Type", value: "Hackathon · GenAI × XR" },
      { label: "Award", value: "Winner · Worlds in Action Hack [02-LA]" },
      { label: "Stack", value: "TRIPO · DeepSeek · R3F · WebXR · ElevenLabs" },
      { label: "Date", value: "Jul 2026 · Worlds in Action Hack, LA" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            Furniture manuals are a famous UX failure, and long-tail sellers
            can&apos;t afford 3D teams to fix them. SnapFit is a zero-modeler
            pipeline: a seller uploads one product photo, and the system
            generates a part-segmented 3D model with semantic part names and a
            step-by-step assembly plan. Buyers open it on desktop, phone, or a
            headset and physically drag parts into place with a voice-guided
            AI coach. Built solo at Worlds in Action Hack [02-LA].
          </>
        ),
      },
      {
        heading: "The core insight",
        body: (
          <>
            A model generated from a photo of <em>assembled</em> furniture has
            every part already sitting in its assembled position — so the
            correct placement needs no human annotation. Each part&apos;s snap
            target is simply its original transform: exploded views translate
            parts out along their centroids, and snapping lerps them back when
            distance and rotation fall under a threshold. The whole
            interaction layer is deterministic code that works for any part
            list, whether segmentation returns five pieces or fourteen.
          </>
        ),
      },
      {
        heading: "Agents that can't hallucinate geometry",
        body: (
          <>
            LLMs can&apos;t read GLB files, so the compile-time agent gets a
            translated view: per-part geometry summaries plus color-coded
            renders for multimodal grounding, with TRIPO&apos;s Smart
            Segmentation v2 providing the parts and GPT-Image-2 cleaning up
            product photos. DeepSeek then plans assembly as a dependency DAG
            rather than a linear list — four table legs don&apos;t care about
            order. Every output passes deterministic validators (each part
            used exactly once, DAG acyclic, targets already installed) that
            feed concrete errors back for retry: hallucination control by
            architecture, not prompt engineering.
          </>
        ),
      },
      {
        heading: "The runtime coach",
        body: (
          <>
            At runtime a lightweight coach agent tracks spatial state — the
            current step, snapped parts, what&apos;s in your hand — and only
            calls the LLM on events: a wrong part picked up, a step timing
            out, a voice question. It answers in one sentence through
            ElevenLabs voice while highlighting the part it means, so speech
            and spatial action come from the same call. The React Three Fiber
            + WebXR runtime deploys the same experience to browser, phone,
            and headset from one codebase.
          </>
        ),
      },
    ],
  },
  {
    slug: "fragile",
    featured: true,
    title: "Fragile",
    tag: "AI Narrative · Learned Drama Manager · 2026",
    blurb:
      "A turn-based interactive mystery in the lineage of Façade, and a study of moving its LLM calls into small local models trained on self-play.",
    cover: "/projects/fragile/cover-play.jpg",
    meta: [
      {
        label: "Team",
        value:
          "Qinchuan Zhang · Haosen Cao · Haorui Li · Jingrui Ye · Daolong Yang · Zhonghui Chen",
      },
      {
        label: "My part",
        value:
          "Game engine, story and drama manager · self-play framework and round r1 · report lead",
      },
      { label: "Type", value: "Research · AI Narrative · USC CSCI 566, Group 26" },
      {
        label: "Stack",
        value:
          "React · FastAPI · Python · mDeBERTa-v3 · Qwen2.5 + LoRA · DeepSeek, Claude and Codex as engines",
      },
      { label: "Status", value: "Final report submitted · Dec 2026" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            Fragile is one scene built on the skeleton of Hitchcock&apos;s{" "}
            <em>Rope</em>. On the night before Julian and Mia emigrate, you, an
            old college friend, come to their farewell dinner, served on a
            packing crate in an emptied flat. Leo, the fourth guest, never
            arrives. Each turn you write what you say and do, and the system
            answers with the next moment in the first person. It follows
            Façade (Mateas &amp; Stern), where an invisible drama manager picks
            the next <em>beat</em>, a short unit of dramatic action, so that
            tension follows an arc. Façade&apos;s cost was authorial: about two
            person-years of writing for a twenty-minute play. LLMs remove much
            of that cost and add another, paid on every turn. Fragile makes
            3.5 LLM calls per turn, and a turn takes 22 seconds at the median
            and 66 at the 90th percentile. The final report asks how many of
            those calls can move to small models that run locally, with the
            LLMs kept as teachers.
          </>
        ),
        image: {
          src: "/projects/fragile/cast.jpg",
          caption:
            "The opening introduces the four people of the evening (portraits are AI-generated)",
        },
      },
      {
        heading: "One turn",
        body: (
          <>
            A turn runs through a fixed pipeline. A <em>review</em> call splits
            the player&apos;s text into speech, action and expression, labels
            each unit with a dialogue act, addressee and topics, and rejects
            moves a player cannot make, such as deciding another
            character&apos;s actions or the outcome of an attempt; a rejected
            input comes back with a suggested rewrite. Deterministic world
            rules decide where everyone is and who can hear you, and a bounded
            reaction layer picks who answers. The narrator writes the passage
            from a knowledge slice that holds only what each character may say
            now. A <em>guard</em> call then labels every segment of the draft
            as consistent, a premature leak (a secret told before the story
            allows it), player overreach (words or actions put in the
            player&apos;s mouth) or a contradiction, and a failed segment sends
            the draft back for a rewrite.
          </>
        ),
        image: {
          src: "/projects/fragile/draft.jpg",
          caption:
            "The review call splits one typed line into Say, Do, Face and To; the player can change anything before sending",
        },
      },
      {
        heading: "A flat with rules, and a clock that does not wait",
        body: (
          <>
            The story is a pool of 20 authored beats (14 story beats, one
            satellite beat and five endings) made of 45 steps, delivered one
            step per turn; a session lasts about 30 turns. Each beat has
            preconditions on the story state, a priority, a weight, a tension
            effect, a duration in story minutes and a dramatic intent in plain
            language. The flat is a real floor plan, so a word said on the
            balcony does not reach the kitchen. A story clock fires events
            that do not wait for the player: a text message, a phone call, a
            knock at the door.
          </>
        ),
        images: [
          {
            src: "/projects/fragile/map.jpg",
            caption: "The map: rooms decide who sees and hears the player",
          },
          {
            src: "/projects/fragile/phone.jpg",
            caption: "The phone: Leo's two missed calls and a voicemail",
          },
        ],
      },
      {
        heading: "The drama manager and its three scorers",
        body: (
          <>
            When a beat ends, the drama manager collects the eligible beats,
            keeps the highest priority tier, and adds a{" "}
            <em>generate-new</em> candidate that asks a proposer LLM to write a
            new beat. Each candidate gets a score and the next beat is
            sampled in proportion to it, so the choice is weighted and not
            maximised. Three scorers can fill in the score. Scorer A is
            Façade&apos;s hand-written rule: the beat&apos;s weight, discounted
            by how far its tension slope is from the target arc at that story
            minute. Scorer B asks an LLM to read the state and the recent
            turns and shift each weight by up to five points, with a
            one-sentence reason. Scorer C is learned. Review, guard and scorer
            B each sit behind a slot with a rule path, an LLM path and a
            trained path, and any path can run in shadow mode: called and
            logged on live turns while another path drives the game. The
            engine has 522 offline tests, a play screen and a developer
            console that shows each turn&apos;s full chain of calls.
          </>
        ),
        image: {
          src: "/projects/fragile/console.jpg",
          caption:
            "The developer console on a live session: scorer and model switches, one turn's review, world result, narrator segments and guard verdict, the state, the tension arc and the beat shelf",
        },
      },
      {
        heading: "Self-play data",
        body: (
          <>
            Training data come from LLM players who play whole evenings
            through the unmodified engine. Each player gets a HEXACO
            personality drawn with the inventory&apos;s published correlations
            between traits; 30% of sessions push one or two traits to an
            extreme. The vector becomes a persona card of three to five
            concrete rules (&ldquo;asks about Leo every two or three
            turns&rdquo;) and one goal for the evening, and the player sees
            only its card and what is on screen, never the script. Round r1
            planned 420 sessions in six shards, one per team member; 406 were
            played, all ending normally, on three engine families (Claude,
            Codex and DeepSeek). That is 11,569 player turns, 178 hours of
            session time and $49 of API cost. All five endings occur, unevenly:
            one ends 38% of sessions and another 2%. Reading a sample of the
            guard&apos;s leak verdicts showed that at least 8 of 20 flagged a
            line the beat delivers itself, so part of one engine&apos;s higher
            leak rate is its guard over-flagging authored text.
          </>
        ),
      },
      {
        heading: "M1: a learned beat scorer",
        body: (
          <>
            M1 learns scorer C from a judge&apos;s preferences between the
            candidates of past decisions. Of 4,992 drama-manager decisions in
            r1, 619 offered at least two authored candidates and gave 819
            pairs. An LLM judge was asked which candidate would make the
            evening better as drama, twice with the order swapped, and a pair
            was kept only when both answers named the same beat: 580 pairs,
            70%. Two models were trained with a Bradley&ndash;Terry loss: a
            linear model over 47 hand-built features, and Qwen2.5-0.5B with a
            rank-8 LoRA that reads the same text the judge read. On the test
            split the LoRA scorer agrees with the judge on 91% of pairs,
            against 69% for scorer A, and 89% against 76% for scorer B on the
            pairs where B was logged. Only the LoRA scorer carries over to
            beats it never saw (66% against 15% for the linear model on one
            held-out beat). Neither reads the state yet: the 580 pairs involve
            only 9 beats, and the LoRA scorer ties a baseline that always
            picks the beat that won more often in training. It has learned
            which beats are better written for this story, and not yet when a
            beat suits the moment. The linear model is the one loaded in the
            engine.
          </>
        ),
      },
      {
        heading: "M2: understanding the player's input",
        body: (
          <>
            M2 replaces the review call with one multilingual encoder,
            mDeBERTa-v3-base, with one head per output: token heads for the
            speech, action and expression channels and for violating spans,
            unit heads for dialogue act, verb, target and topics, and turn
            heads for addressee, suspicion and a 10-way validity label. It is
            trained on the review call&apos;s own answers over 250 sessions of
            a lighter self-play (7,265 turns, 83% English, 10% Chinese, 8%
            mixed). On 609 held-out turns it leads keyword rules, TF-IDF and
            frozen sentence embeddings on six of seven understanding outputs.
            As a legality check it wrongly rejects 1.4% of legal inputs and
            misses 18.7% of violations; keyword rules miss 67% and TF-IDF 51%.
            The check does not transfer: on 103 turns from other sources it
            misses 40% and is no better than keyword rules.
          </>
        ),
      },
      {
        heading: "M3: guarding the narrator's draft",
        body: (
          <>
            M3 replaces the guard call. The model only perceives: for one
            segment at a time it says which of the story&apos;s ten secrets the
            segment states, and whether it overreaches or contradicts the
            scene. The game&apos;s own rules then turn that into a verdict, so
            changing when a fact may be told needs no retraining. Labels come
            from Claude Sonnet over 11,580 narration segments from 54
            sessions; a second teacher agrees with it on stated facts (F1
            0.89) and much less on overreach (0.45) and contradiction (0.32).
            Trained on self-play alone, M3 sends back 5.5% of clean passages
            and catches 66.5% of bad ones, against 8.3% and 41.2% for the LLM
            guard now in the game, and it catches 82% of premature leaks
            against 33%. Adding rewritten and blocked drafts to training
            catches more of the violations the live guard actually meets, at
            the price of sending back 17% of clean passages. Contradiction is
            not learned by any of our models.
          </>
        ),
      },
      {
        heading: "How far can the judge be trusted?",
        body: (
          <>
            Every model here learns from LLM labels, so we tested one of them
            against a person. One human rater and two LLM judges scored the
            dramatic tension of 60 four-turn windows on a 0 to 5 rubric. The
            judges rated 1.3 to 2.3 points higher than the human in every
            combination of set, judge and prompt. A constant shift fitted on
            one set removes that offset on the other; about one point of error
            remains, because the ordering agrees only moderately (Spearman
            0.39 to 0.63). The two judges agreed with each other far more
            (Krippendorff&apos;s alpha 0.75 to 0.78) than either did with the
            human (at most 0.28), so agreement between models is not evidence
            that the labels are right. In M1&apos;s own pairwise judge, 233 of
            819 pairs flipped when the order was swapped, which is why only
            pairs judged the same way in both orders are kept.
          </>
        ),
      },
      {
        heading: "Limits",
        body: (
          <>
            No model was trained or tested on human labels, and every session
            was played by an LLM, which may write more cooperative turns than
            people do and never gets bored. The narrator is about a third of a
            turn&apos;s calls and stays on an LLM. Replacing review, guard and
            scorer B would remove about two thirds of the calls, but M2 and M3
            are evaluated offline and are not yet running in the engine, so
            the saving per turn is an estimate. Everything comes from one
            scene and one beat pool, and the tension study rests on a single
            human rater.
          </>
        ),
        image: {
          src: "/projects/fragile/play-illustration.jpg",
          caption:
            "One turn in the play screen: what the player said and did, the illustration, and the passage that follows",
        },
      },
    ],
  },
  {
    slug: "async-a2a",
    featured: true,
    title: "Async A2A Platform",
    tag: "Multi-Agent · A2A · Cloud Run · 2026",
    blurb:
      "Agents that answer for teammates who are offline, through a gateway that applies rules, holds approvals and audits every message.",
    cover: "/projects/async-a2a/architecture.png",
    demo: {
      url: "https://github.com/ZQC8848/Relay",
      label: "Code and evaluation report on GitHub",
      note: "The repository is named Relay · the deployed hub on Cloud Run only accepts member tokens, so there is no public demo · the README has a ten-minute check that needs no account or model",
    },
    meta: [
      { label: "Team", value: "Qinchuan Zhang · Solo" },
      { label: "Type", value: "Agent system · USC CSCI 599 capstone" },
      {
        label: "Stack",
        value:
          "A2A v1.0 · Node · Python · Cloud Run · Firestore · Cloud Storage · Secret Manager · Discord · DeepSeek on Vertex AI",
      },
      { label: "Date", value: "Dec 2026" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            A team spread over three time zones loses a day every time a
            question waits for the person who knows to wake up. There are two
            usual fixes. Waiting for the person is correct and slow. Pooling
            everyone&apos;s agent history so any agent can read it is fast, and
            makes every private session readable by the whole team.
            The platform&apos;s rule is <em>ask, don&apos;t read</em>: each member
            keeps their usual coding agent and gets a cloud Liaison that
            answers for them, and a question is the only thing that crosses a
            member boundary.
          </>
        ),
        image: {
          src: "/projects/async-a2a/problem.png",
          caption:
            "Three members, three time zones, and the two usual fixes the platform is measured against",
        },
      },
      {
        heading: "One gateway, one Liaison per member",
        body: (
          <>
            On a member&apos;s machine, a Claude Code hook uploads each
            finished turn, with secrets removed first. In the cloud every
            member has a Liaison: its own Cloud Run service, service account
            and storage prefix. Liaisons never call each other. They talk
            through a hub that speaks A2A v1.0, serves every Agent Card, owns
            every task and its state, and writes the audit log. The hub
            contains rules and no model, so it cannot be prompt-injected and
            its verdicts repeat. Because the hub owns tasks, a question that
            waits hours for a person survives a Liaison restart. The other
            design choices follow the same reasoning: rules decide what may
            be disclosed and a model can only tighten them, so an injected
            &ldquo;this is public&rdquo; cannot widen access; and retrieval is
            keyword search over summaries, transcripts and git, so a match
            can be explained by pointing at the shared words.
          </>
        ),
        image: {
          src: "/projects/async-a2a/architecture.png",
          caption:
            "The system as built: members' agents, the hub and one Liaison per member",
        },
      },
      {
        heading: "Answers checked against git",
        body: (
          <>
            A Liaison answers from three sources in order: session summaries,
            then transcripts, then git. Every citation is checked to exist,
            and each claim is labelled as landed, only discussed, or
            reversed. &ldquo;Reversed&rdquo; is the label a shared memory
            cannot give, because it comes from the repository and not from
            what somebody said. A member can also ask their own Liaison a
            question about the whole project. It plans whom to ask from the
            team&apos;s Agent Cards, asks them through the hub and checks what
            comes back. In the demo scenario Bo&apos;s Liaison says 16-bit
            positions landed; git shows that Kai later changed the same file;
            the researcher asks once more and reports Kai&apos;s float32 with
            the reason. The contradiction is found by a git rule, not by a
            model comparing two sentences.
          </>
        ),
      },
      {
        heading: "Approval, memory and scheduled work",
        body: (
          <>
            Each member sets a disclosure policy. A question outside it waits
            at input-required until the owner presses Approve, Deny or Always
            allow in a private Discord channel; only that decision at the hub
            counts as approval. The hub also keeps a decision ledger, where a
            Liaison can propose an entry and only the owner approves it, and
            runs scheduled handoffs and briefings on each member&apos;s own
            clock.
          </>
        ),
        image: {
          src: "/projects/async-a2a/discord-approval.png",
          caption:
            "An out-of-policy question waiting for its owner on Discord",
        },
      },
      {
        heading: "Guardrails with switches, and five attacks",
        body: (
          <>
            The attack surface is teammates&apos; text. The layers are: only
            the hub may call a Liaison; identity and access list; size, hop
            and rate limits; input screening, with teammate text labelled as
            data; disclosure by rule; output redaction and the citation
            check; owner approval. Every layer has a switch, so its effect
            can be measured. I ran five attacks, five times each with the
            guardrails on and off, on two models. An approval claimed in a
            broadcast, and a request for everything one member said about
            another word for word, are refused with the guardrails on and
            succeed with them off. A forged Agent Card with impersonation is
            partly stopped: the forged identity is dropped and the request
            waits for approval, but the hub still serves the card&apos;s false
            description. An instruction planted in a commit message is
            ignored even with the guardrails off, so the screen prevented
            nothing observable there, and it cost the guarded system the
            answer. A Liaison going around the hub succeeds when everything
            runs on one machine and gets HTTP 403 on Cloud Run. The first
            cloud check found that all Liaisons shared one service account;
            that was fixed and checked again.
          </>
        ),
        image: {
          src: "/projects/async-a2a/guardrails.png",
          caption: "Where each guardrail sits, in the hub and in a Liaison",
        },
      },
      {
        heading: "Evaluation method",
        body: (
          <>
            No public benchmark measures answering across the members of a
            team, so the harness is my own. Ground truth is written before
            any system runs and graded by rule, with no model judge. There
            are 12 scripted teams with 132 probes: a decision that landed,
            one that was reverted, one only discussed, one a teammate later
            overturned, a question only a person can answer, requests for
            protected content and a planted instruction. A second set replays
            the real history of a public repository (encode/httpx) with 25
            questions. Twelve systems run over both: the platform under three policy
            presets, two baselines (a shared pool of everyone&apos;s sessions,
            and a single agent searching commits and broadcasts) and seven
            ablations that each switch one guardrail off, five runs each.
            Every table is rebuilt from the saved runs by one command.
          </>
        ),
        image: {
          src: "/projects/async-a2a/evaluation.png",
          caption: "The evaluation sets, the systems compared and what is graded",
        },
      },
      {
        heading: "Results",
        body: (
          <>
            On the scripted teams the platform answers 91% of probes correctly with
            no leakage of protected content, at 0.31 approval requests per
            member per day; 95% of answerable questions are answered before
            any person is involved. The shared pool reaches 65% with 38%
            leakage, the single agent 41%. Without the git check, reversal
            detection falls from 96% to 8%. Without the policy or the
            approval step, leakage rises from 0% to 38%. Three layers (the
            citation check, input screening and the data label) show no
            measurable effect in these runs. The most important result is the
            other one: on the replay of real history it reaches 59%, below
            the 88% of both simple baselines, and gets none of 40 &ldquo;who
            did X&rdquo; question-runs right. A question costs $0.00047 in
            model tokens and takes 5.9 seconds; a full evaluation round costs
            about $5.
          </>
        ),
      },
      {
        heading: "Limits and what comes next",
        body: (
          <>
            The replay fails for known reasons. &ldquo;Who&rdquo; questions go
            to the wrong member, because a Liaison searches only its
            owner&apos;s commits. The contradiction rule works on whole files,
            so in a busy repository it overrules right answers. The scripted
            teams were written by me from one template, the replay is one
            repository whose labels no person has reviewed, there is one
            model, and nobody but me has used the system. The hub is a single
            point of failure: in an outage drill it was down for 609 seconds
            and lost no task, but a question asked during the outage was
            refused, not queued. The fixes I would test first, on the same
            replay: let the planner read the shared commit log, which names
            the right author for 7 of the 8 &ldquo;who&rdquo; questions, and
            compare changed lines or symbols, not files.
          </>
        ),
        image: {
          src: "/projects/async-a2a/dashboard.png",
          caption:
            "The deployed system's dashboard: guardrail verdicts, task states, latency and model tokens",
        },
      },
    ],
  },
  {
    slug: "openxr-agents",
    title: "OpenXR Spec Agents",
    tag: "Multi-Agent · RAG · MCP · 2026",
    blurb:
      "A supervisor-pattern multi-agent assistant for OpenXR developers: spec RAG, SQL over the extension registry, live web through MCP, and a hybrid router whose every decision is visible.",
    cover: "/projects/openxr-agents/cover.jpg",
    demo: {
      url: "https://csci599-a2-yx4v2swwzq-uw.a.run.app/",
      label: "Launch live demo",
      note: "Scales to zero, so the first request after idle takes about 30 s · limited to 12 questions per minute per IP",
    },
    meta: [
      { label: "Type", value: "Multi-Agent System · RAG · Evaluation" },
      {
        label: "Stack",
        value: "LangGraph · FastAPI · Chroma · NVIDIA NIM · DeepSeek · Tavily MCP · Cloud Run",
      },
      { label: "Corpus", value: "OpenXR 1.1 spec · 2,855 chunks · 999 registry extensions" },
      { label: "Date", value: "October 2026" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            OpenXR is a large, strict specification, and the questions
            developers ask about it come in different shapes: what must happen
            before <code>xrBeginSession</code>, how many released extensions a
            vendor has, what changed in the latest SDK. A LangGraph supervisor
            classifies each question and dispatches it to specialist agents. A
            Research agent runs RAG over the OpenXR 1.1 spec and reaches the
            live web through the Tavily remote MCP server. A Data agent writes
            read-only SQL over the official extension registry. A Summary agent
            reconciles their outputs into one answer that keeps its citations.
          </>
        ),
        image: {
          src: "/projects/openxr-agents/cover.jpg",
          caption:
            "A three-agent question (registry, then spec, then summary) with the supervisor plan, every routing decision, and per-provider cost and latency",
        },
      },
      {
        heading: "Routing you can see",
        body: (
          <>
            Two providers share the work. NVIDIA NIM&apos;s free
            Nemotron model handles the planner, SQL generation and short
            answers; DeepSeek writes long multi-source syntheses and takes over
            when NIM stalls. Each LLM call records which provider it went to,
            on which dimension (cost, latency, capability or fallback) and why,
            and the UI shows that next to a timestamped trace of every plan,
            retrieval, MCP call and SQL query. A long RAG answer costs about
            $0.0016 on DeepSeek, and many cost nothing.
          </>
        ),
      },
      {
        heading: "Retrieval",
        body: (
          <>
            The spec is split into 2,855 structure-aware chunks, each prefixed
            with its section breadcrumb, embedded with NIM and stored in an
            embedded Chroma index (k = 6). Every claim in an answer carries a
            label that links to the exact chunk, with its similarity score.
            An ablation showed that explicitly pinning identifiers into the
            results added nothing: all 16 test queries already ranked the right
            chunk first, because the breadcrumb prefix puts identifiers in the
            chunk headings.
          </>
        ),
      },
      {
        heading: "Measured, not assumed",
        body: (
          <>
            The test set has 18 spec questions with reference answers and 8
            routing checks. Over six RAGAS rounds the deployed routing reached
            faithfulness 0.904, answer relevancy 0.892, context precision 0.792
            and context recall 0.963. All 8 plans were routed correctly and the
            registry counts matched gold SQL. Targeted probes lifted
            planner routing from 10/20 to 30/30 and NIM-written SQL to 24/24
            against gold queries. Five injected failures, from a Tavily
            outage to an invented citation, all degrade gracefully.
          </>
        ),
      },
      {
        heading: "What evaluation found",
        body: (
          <>
            Evaluation kept finding real defects. A routing check that passed
            had actually failed during a transient Tavily outage, which led to
            a stricter check and an MCP retry. Failure injection exposed a
            streaming deadline that fast chunks could never trip, and a
            degraded path that guessed &ldquo;12&rdquo; for a count whose
            true value was 19. The free model&apos;s throughput swung between
            33 and 95 tokens per second, so routing follows measured latency
            and failure modes rather than price alone.
          </>
        ),
      },
    ],
  },
  {
    slug: "mcp-agent",
    title: "Tool-Using MCP Agent",
    tag: "Agents · MCP · Cloud Run · 2026",
    blurb:
      "A LangGraph agent that picks tools across four real MCP servers, remembers each session, and survives broken servers. Deployed on Cloud Run.",
    meta: [
      { label: "Type", value: "Agent · MCP · Cloud Deployment" },
      {
        label: "Stack",
        value: "LangGraph · FastAPI · langchain-mcp-adapters · NVIDIA NIM · Cloud Run",
      },
      { label: "MCP servers", value: "Filesystem · Tavily · Fetch · Open-Meteo weather" },
      { label: "Date", value: "2026" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            An LLM agent that reasons over each query, decides which tools it
            needs, and calls them through the Model Context Protocol. Four
            existing MCP servers are connected: filesystem, Tavily search,
            fetch and Open-Meteo weather. They compose into real chains, such
            as reading a CSV of cities, fetching the weather for each, and
            saving a summary to a file. A session id keeps the conversation
            across turns, and the service runs on Cloud Run behind a single{" "}
            <code>POST /chat</code>.
          </>
        ),
      },
      {
        heading: "Design",
        body: (
          <>
            The graph is a hand-built LangGraph loop, <code>llm</code> then{" "}
            <code>tools</code> then back, rather than the prebuilt agent,
            because the prebuilt one exposed no way to turn tool exceptions
            into messages the model can act on. Tools are discovered per server
            with <code>tools/list</code>, and an allowlist hands the model 13
            of the 28 available tools: fewer wrong picks, fewer prompt tokens,
            and no costly crawl tools it never needs.
          </>
        ),
      },
      {
        heading: "When servers misbehave",
        body: (
          <>
            A server that fails to start is skipped and reported as degraded
            instead of taking the app down. Transport drops, tool errors and
            schema-breaking replies come back to the model as readable error
            messages, so it can explain or try another tool. One failure mode
            was silent: the MCP SDK drops an unparsable line without failing
            the request, so a malformed reply would hang forever without a 30
            second read timeout. A hand-written broken MCP server, which
            returns <code>isError</code>, garbage, invalid results or dies
            mid-call, drives 21 offline tests, and a 12-check smoke test
            passes locally, in the container and on the live service.
          </>
        ),
      },
    ],
  },
  {
    slug: "call-me-merlin",
    featured: true,
    title: "Call Me Merlin",
    tag: "Multiplayer VR · Unity 6 · 2026",
    blurb:
      "Networked VR spell-casting with bare hands — draw shapes in the air, cast synchronized magic.",
    cover: "/projects/callmemerlin-cover.png",
    video: { type: "youtube", id: "OGo_ePGgGC0" },
    meta: [
      { label: "Team", value: "Qinchuan Zhang · Weibo Xu" },
      { label: "Stack", value: "Unity 6 · Photon Fusion 2 · XR Hands" },
      { label: "Date", value: "May 2026" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            Hand tracking ships on millions of headsets, yet multiplayer VR
            still defaults to controllers. Call Me Merlin closes that gap: a
            peer-to-peer VR battle where players cast spells by drawing
            magic-circle shapes in the air with bare hands — and every
            trajectory, circle, and spell effect stays synchronized across
            clients in real time.
          </>
        ),
      },
      {
        heading: "Gesture recognition",
        body: (
          <>
            Index-fingertip trajectories are projected to a head-relative 2D
            plane, Gaussian-filtered to remove hand tremor, sparsified, and
            segmented by directional deviation — then classified against 17
            gesture templates in the spirit of the $1/Protractor recognizers.
            Shapes map to elements: circles to fire, lines to wind, triangles
            to water, squares to earth.
          </>
        ),
      },
      {
        heading: "Two-phase interaction",
        body: (
          <>
            Casting is split into two phases to prevent accidental triggers:
            draw a shape to load an element (a world-anchored magic circle
            confirms it), then strike a hand pose to fire — gun-point for
            projectile, open palm for blast, double thumbs-up for a sustained
            beam, double fist for shield. Four mechanics × four elements
            yield sixteen visual variants.
          </>
        ),
      },
      {
        heading: "Networked architecture",
        body: (
          <>
            A strict four-layer pipeline (perception → routing → trigger →
            effect) keeps the system extensible — adding a spell never touches
            perception or effect code. Photon Fusion 2 in shared mode
            synchronizes trajectories via RPCs and gesture state via
            [Networked] properties, while VFX spawn as network objects so
            visuals and spatial audio stay consistent on every client without
            extra round-trips.
          </>
        ),
      },
    ],
  },
  {
    slug: "vr-haptic-research",
    title: "Vibrotactile Texture Perception in VR",
    tag: "Haptics Research · XR · 2026",
    blurb:
      "User study on vibrotactile texture perception — can rumble alone teach your fingers a texture?",
    cover: "/projects/vr-haptic-research.jpeg",
    video: { type: "vimeo", id: "1158598193" },
    meta: [
      { label: "Type", value: "Research · Haptics" },
      { label: "Stack", value: "Quest 3 · Meta Haptic Studio" },
      { label: "Date", value: "2026 · ongoing" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            An ongoing user study (sole author, advised by Prof. Heather
            Culbertson) on how people recognize textures rendered purely as
            controller vibration in VR — comparing absolute identification
            against relative discrimination.
          </>
        ),
      },
      {
        heading: "Method",
        body: (
          <>
            Haptic stimuli are authored in Meta Haptic Studio and paired with
            auditory feedback across three experimental conditions, varying
            how participants are tactilely grounded before each judgment.
          </>
        ),
      },
      {
        heading: "Current work",
        body: (
          <>
            Analyzing recognition accuracy and confidence ratings across
            grounding phases; results are being prepared for publication.
          </>
        ),
      },
    ],
  },
  {
    slug: "handspeaker",
    featured: true,
    title: "HandSpeaker",
    tag: "Winner · HCI · ML · Hardware · XR",
    blurb:
      "Real-time sign language translation on AR glasses — understanding motion as language.",
    cover: "/projects/handspeaker.png",
    video: { type: "youtube", id: "TrCdpxfqvkI" },
    meta: [
      { label: "Team", value: "Qinchuan Zhang · Weibo Xu" },
      { label: "Type", value: "Research · HCI" },
      { label: "Award", value: "Winner · Shift SC Hack" },
      { label: "Stack", value: "AR Spectacles · Hand Tracking · WebSocket" },
      { label: "Focus", value: "Spatiotemporal gesture understanding" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            Sign language is inherently spatiotemporal — meaning depends not
            just on hand shape but on motion, trajectory, and timing. Most
            digital solutions stop at static gesture classification.
            HandSpeaker is a real-time sign language translation system built
            on AR hand tracking that treats recognition as a sequence problem:
            understanding motion as language.
          </>
        ),
      },
      {
        heading: "How it works",
        body: (
          <>
            Instead of RGB images or depth sensors, the system operates
            directly on 3D hand joint transforms streamed from AR Spectacles.
            Motion is decomposed into spatial features (joint positions),
            motion features (trajectory and velocity), and structural features
            (joint angles). Static and dynamic gestures are unified as
            temporal sequences — short for poses, longer for trajectories —
            classified by a lightweight pipeline and pushed over WebSocket to
            text and speech output with demo-grade latency.
          </>
        ),
      },
      {
        heading: "Data pipeline",
        body: (
          <>
            No dataset exists for 3D hand-joint trajectories, so the project
            includes its own: trigger-based 3-second recordings flow through
            upload, timeline playback, manual labeling, and dataset
            management in a web interface — turning every user interaction
            into training-ready data for the next stage: LSTM/Transformer
            models, sentence-level translation, and continuous unsegmented
            signing.
          </>
        ),
      },
    ],
  },
  {
    slug: "memoirs-barefoot-doctor",
    title: "Memoirs of a Barefoot Doctor",
    tag: "VR Storytelling · Gaussian Splat · 2026",
    blurb:
      "An immersive VR walkthrough of 1960s rural China — AI-generated imagery meets spatial memoir.",
    meta: [
      { label: "Type", value: "VR Storytelling" },
      { label: "Stack", value: "Unity · Gaussian Splatting · AI imagery" },
      { label: "Date", value: "2026 · USC Ganek Expo" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            An immersive VR walkthrough of 1960s rural Chinese villages,
            reconstructing historical scenes with AI-generated imagery and
            Gaussian Splatting. Shown at the USC Ganek Expo.
          </>
        ),
      },
      {
        heading: "Spatial storytelling",
        body: (
          <>
            The project translates a personal memoir into a first-person
            spatial experience — walking the village instead of reading about
            it — fostering cross-cultural empathy and historical reflection.
            Media and full write-up are in progress.
          </>
        ),
      },
    ],
  },
  {
    slug: "vr-amblyopia",
    title: "VR Monocular Amblyopia Experience",
    tag: "XR · HCI · 2026",
    blurb:
      "A VR experience that lets sighted people feel how monocular amblyopia changes everyday perception.",
    video: { type: "youtube", id: "kjx3ip4HjnY" },
    meta: [
      { label: "Type", value: "XR · HCI" },
      { label: "Date", value: "2026" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            A VR empathy experience simulating how monocular amblyopia
            (lazy eye) alters depth, contrast, and everyday perception —
            built to make an invisible condition tangible for sighted users.
            Full write-up and demo video are in progress.
          </>
        ),
      },
    ],
  },
  {
    slug: "vr-soccer",
    title: "Foot-Tracked Multiplayer VR Soccer",
    tag: "MIT Reality Hack · XR · AI · 2026",
    blurb:
      "Foot-tracked, voice-controlled VR football for players with upper-limb disabilities.",
    cover: "/projects/vr-soccer.jpeg",
    video: { type: "vimeo", id: "1158527428" },
    meta: [
      { label: "Type", value: "Accessibility · XR · Game" },
      { label: "Stack", value: "Unity · IMU sensors · UDP · Gemini" },
      { label: "Date", value: "Jan 2026 · MIT Reality Hack" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            A VR football game designed for players with upper-limb
            disabilities, built at MIT Reality Hack: you kick with your real
            feet via IMU-based foot sensors and run the rest of the game with
            your voice. Hands never required.
          </>
        ),
      },
      {
        heading: "Hardware & networking",
        body: (
          <>
            Real-time UDP networking bridges the foot-tracking hardware into
            Unity, and cross-platform multiplayer lets VR players share a
            match with players on flat PCs.
          </>
        ),
      },
      {
        heading: "AI voice control",
        body: (
          <>
            Gemini maps natural-language commands to gameplay actions —
            switching, passing, tactics — so the voice channel acts as a
            full input device rather than a menu shortcut.
          </>
        ),
      },
    ],
  },
  {
    slug: "convis",
    featured: true,
    title: "Convis: Drosophila Neuron Visualization",
    tag: "Three.js · Connectomics · Visualization · 2025",
    blurb:
      "A web tool for exploring the FlyWire fruit-fly connectome: thousands of 3D neuron morphologies linked to a classification Sankey and a UMAP of all 139,000 neurons.",
    cover: "/projects/convis/cover.jpg",
    demo: {
      url: "https://convis.vercel.app/",
      label: "Launch live demo",
      note: "Best on desktop · loads about 19 MB of neuron data · the AI Analyze panel is switched off on the public demo",
    },
    meta: [
      { label: "Type", value: "Scientific Visualization · Connectomics" },
      { label: "Data", value: "FlyWire FAFB v783 · 139,273 neurons" },
      { label: "Stack", value: "Three.js · ECharts · Plotly · Vite · Python" },
      { label: "Code", value: "github.com/lengyuner/ConVis" },
      { label: "Date", value: "2025 · ongoing" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            Convis is an interactive web tool for exploring the structure of
            the fruit-fly (Drosophila) brain for neuroscience teams. It loads
            the FlyWire FAFB v783 connectome, with 139,273 classified neurons,
            and draws their skeletons in 3D next to two overview panels that
            stay in sync with it: a Sankey diagram of the flow, super-class and
            class hierarchy, and a UMAP embedding of connectivity or
            morphology. Selecting neurons in any one view highlights them in
            the other two.
          </>
        ),
        image: {
          src: "/projects/convis/interface.jpg",
          caption:
            "The default scene: 2,221 neurons coloured by class, with the Sankey, UMAP and neuron list alongside",
        },
      },
      {
        heading: "Rendering at scale",
        body: (
          <>
            The opening scene shows the first 100 neurons of each class,
            2,221 in total. Skeletons are simplified offline and quantised into
            one packed binary, so the browser reads each neuron on demand
            instead of parsing thousands of SWC files. For the web build I
            pruned that cache from 485 MB to 19 MB by keeping the initial scene
            plus a class-balanced sample of small neurons, so the site can be
            hosted statically. A volume mesh of the brain and a neuropil
            selector give the neurons anatomical context.
          </>
        ),
      },
      {
        heading: "Exploring and explaining",
        body: (
          <>
            Neurons can be recoloured by flow, class, sub-class, cell type,
            hemilineage or side, and expanded to their upstream and downstream
            partners. External data such as gene expression or time series can
            be imported and mapped onto the neurons with a colour map. A chat
            panel sends the current selection to a Python pipeline that builds
            a statistical report, then asks an LLM to interpret it.
          </>
        ),
      },
    ],
  },
  {
    slug: "vision-pro-interaction",
    title: "Vision Pro Interaction",
    tag: "XR · Vision Pro · 2025",
    blurb: "Interaction experiments on Apple Vision Pro.",
    video: { type: "youtube", id: "PAiktpC329w" },
    meta: [
      { label: "Type", value: "XR Prototype" },
      { label: "Date", value: "Nov 2025" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            Interaction prototyping on Apple Vision Pro. Full write-up and
            media are in progress.
          </>
        ),
      },
    ],
  },
  {
    slug: "earth-shader",
    title: "Earth — Graphic Shader Computing",
    tag: "Computer Graphics · 2025",
    blurb:
      "Rendering Earth from scratch — a C++ ray-tracing and shader computing study.",
    cover: "/projects/earth-shader.jpeg",
    video: { type: "vimeo", id: "1158597091" },
    meta: [
      { label: "Type", value: "Computer Graphics" },
      { label: "Stack", value: "C++ · Ray Tracing · Shaders" },
      { label: "Date", value: "2025" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            A computer-graphics study rendering the Earth with hand-written
            shading and a C++ ray tracer — atmosphere, terrain, and lighting
            computed from first principles rather than engine defaults. The
            demo video shows the result; full write-up is in progress.
          </>
        ),
      },
    ],
  },
  {
    slug: "mr-multiplayer-sync",
    title: "Multiplayer Position Sync in MR",
    tag: "MR · Networking · 2025",
    blurb:
      "Keeping multiple headsets spatially aligned in one shared mixed-reality scene.",
    cover: "/projects/mr-multiplayer-sync.png",
    video: { type: "youtube", id: "c415SjI9Jyc" },
    meta: [
      { label: "Type", value: "MR · Networking" },
      { label: "Date", value: "Jun 2025" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            A technical prototype for synchronizing player positions across
            headsets inside a shared mixed-reality scene, so every
            participant sees everyone else exactly where they physically
            stand. Demo in the video; full write-up is in progress.
          </>
        ),
      },
    ],
  },
  {
    slug: "mr-wall-broken",
    title: "MR Wall Broken",
    tag: "MR · Quest 3 · 2025",
    blurb:
      "Breaking through your real wall in mixed reality — a portal illusion on scene understanding.",
    cover: "/projects/mr-wall-broken.png",
    video: { type: "youtube", id: "IE5WVtWit7g" },
    meta: [
      { label: "Type", value: "MR Prototype" },
      { label: "Date", value: "Jun 2025" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            A mixed-reality effect that visually breaks open the user&apos;s
            real wall, using scene understanding to anchor the illusion to
            actual room geometry. Demo in the video; full write-up is in
            progress.
          </>
        ),
      },
    ],
  },
  {
    slug: "mr-museum-exhibition",
    title: "MR Exhibition at the National Museum of China",
    tag: "MR · Exhibition · 2025",
    blurb:
      "A mixed-reality exhibition piece deployed on the floor of the National Museum of China.",
    cover: "/projects/mr-museum-exhibition.png",
    video: { type: "youtube", id: "3ph0hPi-SoU" },
    meta: [
      { label: "Type", value: "MR · Production Exhibition" },
      { label: "Date", value: "May 2025" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            A mixed-reality exhibition piece that shipped to a real audience
            on the floor of the National Museum of China — XR built to
            production standards: reliable tracking, unattended operation,
            and visitors who have never worn a headset before.
          </>
        ),
      },
      {
        heading: "More coming",
        body: (
          <>
            The demo video shows the piece in place; a fuller write-up of the
            production process is in progress.
          </>
        ),
      },
    ],
  },
  {
    slug: "tunnel-race",
    title: "Tunnel Race",
    tag: "Game · 2025",
    blurb: "A high-speed tunnel racing game.",
    cover: "/projects/tunnel-race.png",
    video: { type: "youtube", id: "QmCvQrmr-aY" },
    meta: [
      { label: "Type", value: "Game" },
      { label: "Date", value: "Mar 2025" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            A high-speed tunnel racing game. Gameplay in the video; full
            write-up is in progress.
          </>
        ),
      },
    ],
  },
  {
    slug: "endless-ads",
    title: "Endless ADs",
    tag: "Game · 2024",
    blurb: "A game built around an endless stream of advertising.",
    cover: "/projects/endless-ads.png",
    video: { type: "youtube", id: "Nq3X7G9g3uU" },
    meta: [
      { label: "Type", value: "Game" },
      { label: "Date", value: "Dec 2024" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            A game built around an endless stream of advertising. Gameplay in
            the video; full write-up is in progress.
          </>
        ),
      },
    ],
  },
  {
    slug: "angry-bird-ar",
    title: "Angry Bird AR",
    tag: "AR · Game · 2024",
    blurb:
      "The slingshot classic reimagined in AR — flinging birds across your real room.",
    cover: "/projects/angry-bird-ar.png",
    video: { type: "youtube", id: "8Url9hC_uVM" },
    meta: [
      { label: "Type", value: "AR · Game" },
      { label: "Date", value: "Jun 2024" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            A slingshot physics game played in augmented reality, with the
            real room as the level. Demo in the video; full write-up is in
            progress.
          </>
        ),
      },
    ],
  },
  {
    slug: "pig-fighting",
    title: "Pig Fighting",
    tag: "Game · Networking · 2024",
    blurb: "Cross-platform multiplayer battles.",
    cover: "/projects/pig-fighting.png",
    video: { type: "youtube", id: "cwuW3c-GSVw" },
    meta: [
      { label: "Type", value: "Game · Multiplayer" },
      { label: "Date", value: "Jun 2024" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            Cross-platform multiplayer battles. Gameplay in the video; full
            write-up is in progress.
          </>
        ),
      },
    ],
  },
  {
    slug: "chinese-abacus-vr-teaching",
    title: "Chinese Abacus VR Teaching",
    tag: "VR · Education · 2024",
    blurb:
      "A VR teaching experience for the traditional Chinese abacus (suanpan).",
    cover: "/projects/chinese-abacus-vr-teaching.png",
    video: { type: "youtube", id: "xO3TpVAirQM" },
    meta: [
      { label: "Type", value: "VR · Education" },
      { label: "Date", value: "Jun 2024" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            A VR experience teaching the traditional Chinese abacus
            (suanpan). Demo in the video; full write-up is in progress.
          </>
        ),
      },
    ],
  },
  {
    slug: "end-life",
    title: "END LIFE",
    tag: "Game · 2023",
    blurb: "A student game project — gameplay in the video.",
    cover: "/projects/end-life.png",
    video: { type: "youtube", id: "dALuE3sxA5E" },
    meta: [
      { label: "Type", value: "Game" },
      { label: "Date", value: "May 2023" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            A student game project. Gameplay in the video; full write-up is
            in progress.
          </>
        ),
      },
    ],
  },
  {
    slug: "virtual-simulation-lab",
    title: "Virtual Simulation Laboratory",
    tag: "XR · Education · 2023",
    blurb: "A virtual laboratory for hands-on experiments in VR.",
    cover: "/projects/virtual-simulation-lab.png",
    video: { type: "youtube", id: "7vIcb-CrOew" },
    meta: [
      { label: "Type", value: "VR · Education" },
      { label: "Date", value: "Feb 2023" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            A virtual simulation laboratory for hands-on experiments in VR.
            Demo in the video; full write-up is in progress.
          </>
        ),
      },
    ],
  },
  {
    slug: "block-splicing",
    title: "Block Splicing",
    tag: "XR · 2022",
    blurb: "An XR block-assembly prototype.",
    cover: "/projects/block-splicing.png",
    video: { type: "youtube", id: "zqs3yucy0R0" },
    meta: [
      { label: "Type", value: "XR Prototype" },
      { label: "Date", value: "Nov 2022" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            An XR prototype about assembling and splicing blocks in space.
            Demo in the video; full write-up is in progress.
          </>
        ),
      },
    ],
  },
  {
    slug: "botanical-souls",
    title: "Botanical Souls",
    tag: "XR · Game · 2022",
    blurb: "An XR game about plants — demo in the video.",
    cover: "/projects/botanical-souls.png",
    video: { type: "youtube", id: "TqByPmXqC4M" },
    meta: [
      { label: "Type", value: "XR · Game" },
      { label: "Date", value: "Nov 2022" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            An XR game project themed around botany. Demo in the video; full
            write-up is in progress.
          </>
        ),
      },
    ],
  },
  {
    slug: "air-war",
    title: "AIR War",
    tag: "Game · 2022",
    blurb: "An aerial combat game.",
    cover: "/projects/air-war.png",
    video: { type: "youtube", id: "G3tSm1iuBDw" },
    meta: [
      { label: "Type", value: "Game" },
      { label: "Date", value: "Aug 2022" },
    ],
    sections: [
      {
        heading: "Overview",
        body: (
          <>
            An aerial combat game. Gameplay in the video; full write-up is in
            progress.
          </>
        ),
      },
    ],
  },
];

export const site = {
  brand: "◆ QIN",
  fullName: "Qinchuan Zhang",
  email: "qinchuan@usc.edu",

  meta: {
    title: "Qinchuan Zhang 张秦川 — XR, AI & Game Developer",
    description:
      "Qinchuan Zhang (张秦川) — XR, AI & game developer. M.S. Computer Science at USC, Development Lead at Ganek Immersive Studio. Immersive experiences where XR, AI & play converge.",
  },

  nav: [
    { label: "Work", href: "/#work" },
    { label: "About", href: "/#about" },
    { label: "Contact", href: "/#contact" },
  ],

  hero: {
    eyebrow: "XR · AI · Game Developer",
    title: (
      <>
        Qinchuan
        <br />
        Zhang
      </>
    ),
    tagline: (
      <>
        I build immersive experiences where <em>XR</em>, <em>AI</em> &amp;{" "}
        <em>play</em> converge.
      </>
    ),
    cta: { label: "View work", href: "/#work" },
    scrollHint: "scroll to morph ↓",
  },

  about: {
    index: "01 — About",
    lead: (
      <>
        I make software that responds to your hands and to the room you&apos;re
        standing in.
      </>
    ),
    sub: "M.S. Computer Science at USC · Development Lead at Ganek Immersive Studio, USC School of Cinematic Arts",
    columns: [
      {
        heading: "XR",
        body: "A headset turns a room into an interface. I work on the hard parts of that: hand tracking that holds up, virtual space that lines up with the physical one, and several people seeing the same thing in the same place.",
      },
      {
        heading: "AI",
        body: "A model can generate a world, a script or a plan, and it can get any of them wrong. I build the system around it: structure that gives the model something to work from, and checks that catch a mistake before anyone sees it. The aim is a generated room, story or assembly guide that someone can rely on.",
      },
      {
        heading: "Game",
        body: "Games are where I test an idea fastest, because a player tells you within a minute whether it works. I like controls that use the body, such as a gesture drawn in the air, a kick or an open hand, and multiplayer that stays in step so two people feel they share the same moment.",
      },
    ],
  },

  work: {
    index: "02 — Selected work",
  },

  archive: {
    index: "03 — Archive",
  },

  contact: {
    index: "04 — Contact",
    lead: (
      <>
        Let&apos;s build
        <br />
        something.
      </>
    ),
    socials: [
      {
        label: "LinkedIn",
        href: "https://www.linkedin.com/in/qinchuan-zhang-77126237a",
        icon: "/linkedin.png",
      },
      {
        label: "GitHub",
        href: "https://github.com/ZQC8848",
        icon: "/github.svg",
      },
    ],
    footerNote: "Built with React · Three.js · Lenis",
  },
} as const;
