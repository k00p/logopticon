// Shared by the live camera and by the off-screen label-overlap check, so the
// test looks through the same lens the booth does.

export const FIELD_OF_VIEW = 52;
export const NEAR_PLANE = 0.05;
export const FAR_PLANE = 5000;
// The booth view looks at a point this far below eye height, out at the camp
// radius. Keep in sync with CameraRig.
export const BOOTH_LOOK_DROP = 2.2;
