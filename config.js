// חיבור ל-Supabase.
// כל עוד השדות ריקים, האתר עובד ב"מצב הדגמה": הפניות והשינויים נשמרים רק בדפדפן הזה.
// אחרי שמחברים פרויקט Supabase, ממלאים כאן את כתובת הפרויקט ואת המפתח הציבורי (publishable / anon).
// המפתח הציבורי מיועד להיות גלוי באתר. אף פעם לא שמים כאן את המפתח הסודי (service_role / secret).
window.SITE_CONFIG = {
  supabaseUrl: 'https://bixdfubvngjpoiwcpjai.supabase.co',
  supabaseKey: 'sb_publishable_E2ckyMsJy90rF7nGWAcsUg_mKT2xiZB',
  // מדידה. כל עוד ריק, אין מדידה ואין הודעה לגולש. המזהים האלה גלויים לכולם ואינם סוד.
  clarityId: '', // מפת חום והקלטות (Microsoft Clarity)
  gaId: '' // גוגל אנליטיקס, מתחיל ב-G-
};
