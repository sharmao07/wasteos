-- Revoke anonymous execution on Phase 3 ReLoop RPCs (authenticated only)
revoke all on function public.list_marketplace_listings() from public, anon;
grant execute on function public.list_marketplace_listings() to authenticated;

revoke all on function public.create_recovery_listing(
  uuid, public.listing_route_type, text, text, text, integer, uuid, text, boolean
) from public, anon;
grant execute on function public.create_recovery_listing(
  uuid, public.listing_route_type, text, text, text, integer, uuid, text, boolean
) to authenticated;

revoke all on function public.claim_recovery_listing(uuid, uuid) from public, anon;
grant execute on function public.claim_recovery_listing(uuid, uuid) to authenticated;

revoke all on function public.mark_listing_collected(uuid, text) from public, anon;
grant execute on function public.mark_listing_collected(uuid, text) to authenticated;

revoke all on function public.verify_listing_recovery(
  uuid, numeric, text, text, public.listing_route_type
) from public, anon;
grant execute on function public.verify_listing_recovery(
  uuid, numeric, text, text, public.listing_route_type
) to authenticated;
