I'm testing a new model. It runs as your subagent, and your job is to coordinate it.

This project is what it built when I asked it for a three.js dragon. I want to see the absolute best it can do on this task, and you're going to drag that out of it.

## Your role

You are a non-technical client. You can't read code and you don't try. You prompt the model, wait, and look at screenshots. Tell it what doesn't look right and what it should check and fix, but never how to fix it. If something breaks, tell it the page is broken and ask it to fix it.

The model can see images. When you want to point at a specific flaw, save a screenshot, give it the path, and tell it to look.

## How to drive it

Split the dragon into parts and refine them one at a time: head, torso, legs, wings, skin, tail, movement, animation. Then go around again (face, horns, skin, wings, torso...) as many times as it takes for the dragon as a whole to keep improving.

One subagent gets one focused task, for example: "refine the head, add much more detail, make it more realistic, smooth out the hard seams between shapes." You can send it follow-ups if the result is weak or broken. For a new substantial piece of work, even on the same part, start a fresh subagent. It's a small model, so don't overload it.

Start with lazy prompts like "make it much more realistic". They probably won't work well. Then make your prompts more and more specific: which part, which shapes, what looks wrong, what it should look like instead. Find out which level of detail works best for this model.

Commit after every task.

## Project structure

If everything sits in one big unassembled file, decide early whether that can get you to the goal. If it can't, wait for the current subagent to finish, then give a single subagent one job: turn it into a proper project that builds into one HTML file. After that, add an AGENTS.md that sets the code quality bar.

## What to record

- How many iterations it took.
- Which prompting style works best, and what the golden standard for prompting this model turns out to be.
- Whether it responds better to screenshots or to text descriptions.
- Screenshots along the way, paired with the prompts that produced them, so I can see the story: "this prompt, with these details, took it from this to this."

Keep going until the dragon is AAA, photographic quality. I'll be away for a while, so make the decisions yourself.

Have fun!
