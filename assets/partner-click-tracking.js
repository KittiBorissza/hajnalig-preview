/* Integration module, no analytics loaded and no network/collection until explicit consent.
   Use decoratePartnerLink(anchor, link, {placement,campaign}) on all partner CTAs.
   Wire consent predicate and send callback from the site's approved analytics integration. */
export function decoratePartnerLink(anchor, link, {placement='profil',campaign='hegyi_kalauz'}={}) {
  if (!link || !link.link_id || !link.partner_id) throw new Error('Missing partner link identity');
  const url = new URL(link.url);
  const external = ['https:','http:','mailto:','tel:'].includes(url.protocol);
  if (!external) throw new Error('Unsupported partner link');
  if (['website','booking','webshop'].includes(link.type) && link.relationship==='partner' && url.protocol==='https:') {
    for (const key of [...url.searchParams.keys()]) if (key.toLowerCase().startsWith('utm_')) url.searchParams.delete(key);
    url.searchParams.set('utm_source','szentgyorgyhegyhajnalig.com');
    url.searchParams.set('utm_medium','referral');
    url.searchParams.set('utm_campaign',campaign);
    url.searchParams.set('utm_content',link.partner_id+'_'+placement);
  }
  anchor.href=url.href;
  Object.assign(anchor.dataset,{partnerId:link.partner_id,partnerLinkId:link.link_id,
    partnerLinkType:link.type,partnerRelationship:link.relationship,partnerPlacement:placement,partnerCampaign:campaign});
  return anchor;
}
export function attachPartnerClickTracking({root=document,hasConsent=()=>false,send=()=>{},onError=()=>{}}={}) {
  const handler=event=>{
    if (event.defaultPrevented || (event.type==='auxclick' && event.button!==1) || (event.type==='click' && event.button!==0)) return;
    const a=event.target?.closest?.('a[data-partner-link-id]');
    if (!a || !hasConsent()) return;
    const d=a.dataset;
    const eventName='partner_link_click';
    // No target URL, text, email, phone, user identifiers or personal fields.
    try { send(eventName,{partner_id:d.partnerId,link_id:d.partnerLinkId,link_type:d.partnerLinkType,
      relationship:d.partnerRelationship,placement:d.partnerPlacement,partner_campaign:d.partnerCampaign}); }
    catch(error) { onError(error); }
    // Never block navigation, calling, email or the map.
  };
  root.addEventListener('click',handler);
  root.addEventListener('auxclick',handler);
  return ()=>{root.removeEventListener('click',handler);root.removeEventListener('auxclick',handler);};
}
