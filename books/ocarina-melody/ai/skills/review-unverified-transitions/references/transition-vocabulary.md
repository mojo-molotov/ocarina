# Transition vocabulary (the load-bearing dataset)

A `drive_page` is **transitioning** if its terminal act calls one of these connectors. Each pairs with the verify(es) that must follow:

| Transitioning action                                                  | Lands on                                    | Required verify(es)                                                                                                         |
| --------------------------------------------------------------------- | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `open_home_page`, `navigate_home_via_sidebar`, `click_go_to_homepage` | homepage                                    | `verify_homepage`                                                                                                           |
| `logout_session`, `logout_via_sidebar`                                | homepage                                    | `verify_homepage`                                                                                                           |
| `open_login_page`, `navigate_to_login_via_sidebar`                    | login page                                  | `verify_login_page` / `verify_login_success` / `verify_login_failed`                                                        |
| `login_with_credentials`                                              | authenticated context (login-page-side)     | `verify_login_success` or `verify_login_failed`                                                                             |
| `open_history_page`, `navigate_to_history_via_sidebar`                | history page (or redirect if logged out)    | `verify_history_page` or `verify_history_inaccessible`                                                                      |
| `open_appointment_page`                                               | appointment form (or redirect)              | `verify_appointment_page` or `verify_appointment_inaccessible`                                                              |
| `open_profile_page`, `navigate_to_profile_via_sidebar`                | profile (or redirect)                       | `verify_profile_page` or `verify_profile_inaccessible`                                                                      |
| `submit_appointment`                                                  | confirmation (or stays on form if rejected) | `verify_booking_confirmed` or `verify_booking_not_confirmed`                                                                |
| `navigate_back_to_history`, `navigate_forward_from_history`           | wherever the back-forward stack lands       | one of `verify_back_button_did_not_restore_history`, `verify_history_inaccessible`, `verify_history_inaccessible_on_reload` |

The accepted **verify vocabulary** (must start with `verify_`): `verify_homepage`, `verify_login_page`, `verify_login_success`, `verify_login_failed`,
`verify_history_page`, `verify_history_inaccessible`, `verify_history_inaccessible_on_reload`, `verify_appointment_page`,
`verify_appointment_inaccessible`, `verify_profile_page`, `verify_profile_inaccessible`, `verify_profile_has_no_form_fields`,
`verify_booking_confirmed`, `verify_booking_not_confirmed`, `verify_back_button_did_not_restore_history`, `verify_facility_in_history`,
`verify_visit_dates_in_history`, `verify_history_date_order`, `verify_history_is_empty`, `verify_has_appointments`, `verify_booking_in_history`,
`verify_*_on_confirmation`.

If the project adopts a new action or verify, add it here. Treat additions to either column as a dataset change — surface the proposed addition before
editing this list (see `CLAUDE.md` → "Datasets are authoring decisions").
