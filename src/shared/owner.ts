/**
 * The single owner account used while Vektor has no login (design spec, section 7).
 * Created by a migration; every request resolves to it until accounts arrive.
 */
export const OWNER_USER_ID = '00000000-0000-4000-8000-000000000001';
