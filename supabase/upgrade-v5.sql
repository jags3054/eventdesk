-- =====================================================================
-- EventDesk v5 upgrade: standard terms and conditions
-- Sets the default terms for your business (only if none are saved yet).
-- Safe to run - keeps all your data.
-- =====================================================================

alter table business_settings alter column terms set default '1. Validity: This quotation is valid for 15 days from the date it was issued. After that, prices may change depending on vendor rates and availability.
2. Postponement: You may move the event to a new date once without extra charge, if you tell us at least 15 days before the original date and the new date is available. Any price difference on the new date applies.
3. Venue and permissions: The client must arrange venue permissions, police or society permissions, and any music or sound licences, unless this quotation says otherwise.
4. Damages: The client is responsible for any damage or loss to décor, props, equipment or rented items caused by guests.
5. Photography and promotion: We may use photos of our décor and setup on our website and social media, unless the client asks us in writing not to.
6. Final décor: Flowers, fabrics and colours may vary slightly from reference images, depending on what is in season and available.
7. Acceptance: Paying the advance means the client accepts all of these terms and conditions.';

update business_settings set terms = '1. Validity: This quotation is valid for 15 days from the date it was issued. After that, prices may change depending on vendor rates and availability.
2. Postponement: You may move the event to a new date once without extra charge, if you tell us at least 15 days before the original date and the new date is available. Any price difference on the new date applies.
3. Venue and permissions: The client must arrange venue permissions, police or society permissions, and any music or sound licences, unless this quotation says otherwise.
4. Damages: The client is responsible for any damage or loss to décor, props, equipment or rented items caused by guests.
5. Photography and promotion: We may use photos of our décor and setup on our website and social media, unless the client asks us in writing not to.
6. Final décor: Flowers, fabrics and colours may vary slightly from reference images, depending on what is in season and available.
7. Acceptance: Paying the advance means the client accepts all of these terms and conditions.'
where terms is null or trim(terms) = '';
