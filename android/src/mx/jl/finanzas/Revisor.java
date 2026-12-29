package mx.jl.finanzas;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONObject;

/** Cada 15 minutos o más, según Android, revisa si hay un aviso nuevo en el repositorio privado. */
public class Revisor extends JobService {
  static SharedPreferences datos(Context c) { return c.getSharedPreferences("finanzas", Context.MODE_PRIVATE); }

  static void programar(Context c) {
    JobScheduler s = c.getSystemService(JobScheduler.class);
    if (s.getPendingJob(1) != null) return;
    s.schedule(new JobInfo.Builder(1, new ComponentName(c, Revisor.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(15 * 60 * 1000L).setPersisted(true).build());
  }

  static void notificar(Context c, String id, String titulo, String texto) {
    NotificationManager n = c.getSystemService(NotificationManager.class);
    n.createNotificationChannel(new NotificationChannel("ideas", "Recomendaciones y oportunidades", NotificationManager.IMPORTANCE_HIGH));
    PendingIntent abrir = PendingIntent.getActivity(c, 0, new Intent(c, Principal.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    n.notify(id, 1, new Notification.Builder(c, "ideas").setSmallIcon(R.drawable.aviso).setColor(0xffcfc0f4).setContentTitle(titulo).setContentText(texto).setStyle(new Notification.BigTextStyle().bigText(texto)).setContentIntent(abrir).setAutoCancel(true).build());
  }

  private Thread hilo;
  @Override public boolean onStartJob(JobParameters p) {
    hilo = new Thread(() -> { boolean repetir = false; try { revisar(); } catch (Exception e) { repetir = true; } jobFinished(p, repetir); });
    hilo.start();
    return true;
  }
  @Override public boolean onStopJob(JobParameters p) { return true; }

  private void revisar() throws Exception {
    SharedPreferences d = datos(this);
    Widget.pintar(this);
    String repo = d.getString("repo", null), token = d.getString("token", null);
    if (repo == null || token == null) return;
    if (AppWidgetManager.getInstance(this).getAppWidgetIds(new ComponentName(this, Widget.class)).length > 0) {
      String r = leer(repo, token, "resumen.json");
      if (r != null) Widget.guardar(this, r);
    }
    if (!d.getBoolean("activos", false)) return;
    String t = leer(repo, token, "aviso.json");
    if (t == null) return;
    JSONObject a = new JSONObject(t);
    String id = a.getString("id");
    if (id.equals(d.getString("ultimo", ""))) return;
    // "hasta" evita mostrar tarde un aviso que ya no sirve
    if (a.optLong("hasta", Long.MAX_VALUE) > System.currentTimeMillis()) notificar(this, id, a.getString("titulo"), a.optString("texto"));
    d.edit().putString("ultimo", id).apply();
  }

  /** Lee un archivo del repositorio privado; null si todavía no existe. */
  private static String leer(String repo, String token, String archivo) throws Exception {
    HttpURLConnection h = (HttpURLConnection) new URL("https://api.github.com/repos/" + repo + "/contents/" + archivo).openConnection();
    try {
      h.setConnectTimeout(15000); h.setReadTimeout(15000); h.setInstanceFollowRedirects(false);
      h.setRequestProperty("Authorization", "Bearer " + token);
      h.setRequestProperty("Accept", "application/vnd.github.raw+json");
      h.setRequestProperty("User-Agent", "finanzas-app");
      if (h.getResponseCode() != 200) return null;
      ByteArrayOutputStream o = new ByteArrayOutputStream();
      try (InputStream i = h.getInputStream()) { byte[] b = new byte[4096]; for (int n; (n = i.read(b)) > 0 && o.size() < 65536; ) o.write(b, 0, n); }
      return o.toString("UTF-8");
    } finally { h.disconnect(); }
  }
}
