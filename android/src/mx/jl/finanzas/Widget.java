package mx.jl.finanzas;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.View;
import android.widget.RemoteViews;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/** Resumen en la pantalla de inicio. El ojo oculta los montos. */
public class Widget extends AppWidgetProvider {
  private static final String OJO = "mx.jl.finanzas.OJO";

  @Override public void onReceive(Context c, Intent i) {
    if (OJO.equals(i.getAction())) {
      SharedPreferences d = Revisor.datos(c);
      d.edit().putBoolean("oculto", !d.getBoolean("oculto", false)).apply();
      pintar(c);
    } else super.onReceive(c, i);
  }
  @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { Revisor.programar(c); pintar(c); }

  /** Guarda el resumen si es más nuevo que el que hay. */
  static void guardar(Context c, String json) {
    try {
      SharedPreferences d = Revisor.datos(c);
      long e = new JSONObject(json).getLong("e");
      if (e < d.getLong("resumenDe", 0)) return;
      d.edit().putString("resumen", json).putLong("resumenDe", e).apply();
    } catch (Exception x) { return; }
    pintar(c);
  }

  static void pintar(Context c) {
    AppWidgetManager m = AppWidgetManager.getInstance(c);
    ComponentName yo = new ComponentName(c, Widget.class);
    if (m.getAppWidgetIds(yo).length == 0) return;
    int fijo = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
    SharedPreferences d = Revisor.datos(c);
    boolean oculto = d.getBoolean("oculto", false);
    RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
    v.setOnClickPendingIntent(android.R.id.background, PendingIntent.getActivity(c, 0, new Intent(c, Principal.class), fijo));
    v.setOnClickPendingIntent(R.id.w_ojo, PendingIntent.getBroadcast(c, 0, new Intent(c, Widget.class).setAction(OJO), fijo));
    v.setImageViewResource(R.id.w_ojo, oculto ? R.drawable.ojo_no : R.drawable.ojo);
    v.setContentDescription(R.id.w_ojo, oculto ? "Mostrar montos" : "Ocultar montos");
    try {
      JSONObject r = new JSONObject(d.getString("resumen", ""));
      String g = r.optString("g"), p = r.optString("p");
      v.setTextViewText(R.id.w_total, oculto ? "$ • • • •" : r.getString("total"));
      v.setTextViewText(R.id.w_gana, oculto || g.isEmpty() ? p : g + " (" + p + ")");
      v.setTextColor(R.id.w_gana, r.optBoolean("baja") ? 0xffff8175 : 0xff62d59b);
      v.setTextViewText(R.id.w_fecha, fecha(r.getJSONArray("fs"), oculto));
      int o = r.optInt("opp");
      v.setTextViewText(R.id.w_opp, o == 1 ? "1 oportunidad" : o + " oportunidades");
      v.setViewVisibility(R.id.w_opp, o > 0 ? View.VISIBLE : View.GONE);
      v.setViewVisibility(R.id.w_ojo, View.VISIBLE);
    } catch (Exception e) {
      v.setTextViewText(R.id.w_total, "Finanzas");
      v.setTextViewText(R.id.w_gana, "");
      v.setTextViewText(R.id.w_fecha, "Toca para empezar");
      v.setViewVisibility(R.id.w_opp, View.GONE);
      v.setViewVisibility(R.id.w_ojo, View.GONE);
    }
    m.updateAppWidget(yo, v);
  }

  private static String fecha(JSONArray fs, boolean oculto) throws Exception {
    LocalDate hoy = LocalDate.now();
    for (int i = 0; i < fs.length(); i++) {
      JSONObject f = fs.getJSONObject(i);
      LocalDate x = LocalDate.parse(f.getString("f"));
      long n = ChronoUnit.DAYS.between(hoy, x);
      if (n < 0) continue;
      String cuando = n == 0 ? "Hoy" : n == 1 ? "Mañana" : x.format(DateTimeFormatter.ofPattern("d 'de' MMMM", new Locale("es", "MX")));
      return cuando + ": " + f.getString(oculto ? "o" : "t");
    }
    return "";
  }
}
