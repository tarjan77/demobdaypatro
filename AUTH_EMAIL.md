# Authentication email setup

In Firebase Authentication > Templates > Password reset, set the sender name to Birthday Patro, reply-to to info@birthdaypatro.com, and subject to Reset your Birthday Patro password. Apply the verified custom domain after DNS verification. Keep the built-in service; no SMTP provider is needed. Set the action URL to https://birthdaypatro.com/auth-action **only after** the route is deployed and tested. The handler supports password reset, email verification, email recovery and email-change verification.

Paste the HTML below into the password reset message body if the console supports it. Firebase must substitute %LINK% at send time. Do not paste an actual one-time recovery link. Keep all verification and other email templates working.

```html
<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;color:#25342b;padding:24px">
  <h2 style="color:#477553;margin:0">Birthday Patro</h2>
  <p style="font-size:11px;color:#647267;letter-spacing:2px">YOUR SPECIAL DAYS</p>
  <hr style="border:0;border-top:1px solid #e1e8e0">
  <h2>Reset your password</h2>
  <p>Hi there,</p>
  <p>We received a request to reset your Birthday Patro password. Choose a new password using the button below.</p>
  <p style="margin:28px 0"><a href="%LINK%" style="background:#477553;color:#fff;display:inline-block;padding:14px 24px;border-radius:8px;text-decoration:none;font-weight:bold">Reset my password</a></p>
  <p style="font-size:13px;color:#667369">If the button doesn't work, <a href="%LINK%" style="color:#477553">click this link</a> or copy and paste the following address into your browser:</p>
  <p style="font-size:12px;overflow-wrap:anywhere;word-break:break-all"><a href="%LINK%">%LINK%</a></p>
  <p>If you didn't request a password reset, you can safely ignore this message.</p>
  <p>Warm regards,<br>The Birthday Patro Team</p>
  <hr style="border:0;border-top:1px solid #e1e8e0">
  <p style="font-size:12px;color:#667369">birthdaypatro.com · info@birthdaypatro.com</p>
</div>
```

Test with a newly requested link, an expired link, a reused link, and email verification. Check Gmail's Show original for SPF, DKIM and DMARC; inbox placement is not guaranteed.
