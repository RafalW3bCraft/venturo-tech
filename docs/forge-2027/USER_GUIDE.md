# User guide

## Sign in and open the desk

1. Open `/account`. Create an account with an email and passphrase (15–128
   characters) or sign in. Protected links such as `/inspect` redirect to
   `/account?next=inspect` and return you to the desk after sign-in.
2. The overview at `/dashboard` lists your own recent observations and links to
   Recording, Device camera and Network CCTV sources.

## Inspect a source

1. Choose **Recording** and **Browse files** for a local MP4/WebM/MOV, or
   **Camera** and **Connect camera** (allow permission), or **Network CCTV**
   with a credential-free HTTPS HLS address.
2. Select the full or centre region and a change threshold. Play normal motion
   before calibrating. The assistant can propose threshold, calibration,
   source and watch changes; nothing changes until **Confirm change**.
3. Capture decisions manually or every two seconds. Each decision stores media
   time, measurements, threshold, reviewer and source. **Replay frame** returns
   to the recorded media time while that recording remains attached.
4. Review flags against the original footage. **Record locally** stores a human
   label in the tab; **Review selected decision** sends bounded measurements to
   configured cloud providers and **Approve and save to Meko** is a separate
   explicit action.

## Optional two-factor authentication

1. In **My workspace**, under **Two-factor authentication**, choose **Set up
   authenticator**. Add the displayed secret to an authenticator app (or use
   the setup URI) and enter the 6-digit code to enable it.
2. Save the eight one-time recovery codes shown once after enrollment. Each
   code works a single sign-in if the authenticator is unavailable; regenerate
   them from the workspace with your password and a current code.
3. Sign-in then requires the current 6-digit code or an unused recovery code.
   Disabling requires your current password and a valid code. The
   administrator account uses hosting-managed password rotation instead.

## Record confirmed interruption and direct cost

1. In **Confirmed interruption & impact**, name the shift and set the shift
   start and end (second precision supported).
2. Choose **Add interruption** and enter start, end, status (**Confirmed**,
   **Suspected** or **Dismissed**) and a short label. New rows require an
   explicit end before saving; they never default to the full shift.
3. Choose **Add planned break** and enter its start and end.
4. Enter **Cost rate per minute** (blank = unknown), **Currency** and **Rate
   basis** (required whenever a rate is entered). A zero rate is valid.
5. Review the live figures: confirmed interval union, planned breaks excluded,
   eligible confirmed time, suspected time (not counted) and estimated direct
   cost.
6. Choose **Save shift record**. The status shows the saved revision. Saving
   unchanged data does not create another revision; editing and saving the same
   record adds a revision and keeps history.
7. **Export report** downloads a TXT shift report containing decisions and the
   confirmed interruption/cost section. The print view includes the same impact
   record. Saved shift records can be reopened from the list under the form.

**Saved shift records** lists your shifts, most recently updated first.
Select **Older shifts** or **Newer shifts** to move five records at a time.
**Shared with you** has its own page controls.

Choose **Download saved shifts (JSON)** for just the page you are viewing.
When you have more than five saved shifts, **Download all saved shifts (JSON)**
collects up to 200 in one file. Stop editing until it finishes. Check the
downloaded count and the oldest and newest shifts before relying on the file.
If the connection fails or a change is detected, try again. Above 200 shifts,
the combined download stops without creating a file. Save each page separately.

Both files include the latest saved times, labels, rates and estimates. Trial
files have `practice` set to `true`. Neither file restores your account or
includes unsaved edits, past revisions, translation notes, sharing permissions
or records shared with you. Keep downloads private and remove them from shared
devices. Ending a trial or revoking access cannot erase a downloaded file.

To pass a record to the next shift, open it, enter the reviewer's account email under
**Handover sharing** and choose **Share record**. The reviewer sees it under
**Shared with you**, opens it read-only and can export the report, but cannot
edit, reshare or read other accounts' records. Choose **Revoke** to remove
their access immediately.

The cost is an estimated direct cost from your inputs; opportunity cost and
savings are not calculated.

## Check a handover

Choose **Shift handover in Hindi or Tamil**, select the language and check the
times and estimate against the saved shift. **Download handover** marks
practice data and distinguishes a local summary from a translated note.

If your regular account offers **Translate note with Sarvam AI**, use only
text approved for external processing. The English note stays in the download
when translation fails. A numeric difference can also block the translated
text. Ask a fluent reviewer to check the original, including negations, units,
names of parts and action order. Keep downloaded files private.

## Test video and translation separately

1. Open [the workspace](https://venturo.cv/account), choose **Try a shift without signing up**, expand **Test a recording** and press play. The 20-second [synthetic MP4](../../frontend/public/venturo-line-test.mp4) has no audio or camera input.
2. Watch the reading below the player. Expect low light from 5 to 9 seconds and overexposure from 12 to 16 seconds. Other sections show moving cartons under normal lighting. A brief scene change can appear after a transition. Playback sampling depends on the device. The line keeps moving throughout. These lighting events do not count as confirmed downtime.
3. For the full desk, download the MP4 and open **Recording** then **Choose video** as a regular member. Use the full frame and an 18% threshold. Keep external review off. Neither path requires sharing real plant footage.
4. For a separate translation check, use a regular account and open **Shift handover in Hindi or Tamil** in a shift record. Select a language, enter a fictional English note such as “Check line 2.” and choose **Translate note with Sarvam AI**. Check the digits, timing and meaning with a fluent reviewer. The temporary trial keeps its summary local.
