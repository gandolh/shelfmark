/**
 * Names the person a sign-out is for, by the id in the session. When the session in this browser is somebody else's, the
 * server answers 409 and ends nothing.
 */
export const PERSON_HEADER = "x-shelfmark-person";
