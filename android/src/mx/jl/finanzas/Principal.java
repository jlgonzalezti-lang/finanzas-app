package mx.jl.finanzas;

import android.Manifest;
import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Muestra la app web, que se actualiza sola, y le presta los avisos de Android. */
public class Principal extends Activity {
  static final String HOST = "jlgonzalezti-lang.github.io", INICIO = "https://" + HOST + "/finanzas-app/";
  private WebView web;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    web = new WebView(this);
    web.setBackgroundColor(0xff17141b);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setTextZoom(100);
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        // Solo la app se abre aquí adentro; todo lo demás va al navegador
        if ("https".equals(u.getScheme()) && HOST.equals(u.getHost()) && String.valueOf(u.getPath()).startsWith("/finanzas-app/")) return false;
        if ("https".equals(u.getScheme())) try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { }
        return true;
      }
      @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
        if (r.isForMainFrame()) v.loadDataWithBaseURL(null, "<meta name=viewport content='width=device-width'><body style='background:#17141b;color:#f5f0f7;font:18px sans-serif;padding:32px'><p>No hay conexión.</p><p><a style='color:#cfc0f4' href='" + INICIO + "'>Intentar otra vez</a></p>", "text/html", "utf-8", null);
      }
    });
    web.addJavascriptInterface(new Puente(), "Android");
    setContentView(web);
    web.loadUrl(INICIO);
    Revisor.programar(this);
  }

  @Override public void onBackPressed() {
    web.evaluateJavascript("(()=>{const h=document.getElementById('hoja');if(h&&h.open){h.close();return 1}return 0})()", r -> { if (!"1".equals(r)) moveTaskToBack(true); });
  }
  @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

  private boolean permitido() { return Build.VERSION.SDK_INT < 33 || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED; }
  private void avisarPagina(boolean ok) { runOnUiThread(() -> web.evaluateJavascript("window.alResponderAvisos&&alResponderAvisos(" + ok + ")", null)); }
  private void probar() {
    Revisor.datos(this).edit().putBoolean("activos", true).apply();
    Revisor.programar(this);
    Revisor.notificar(this, "prueba", "Avisos activados", "Aquí te llegarán tus recomendaciones y oportunidades.");
    avisarPagina(true);
  }
  @Override public void onRequestPermissionsResult(int c, String[] p, int[] r) {
    if (r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED) probar(); else avisarPagina(false);
  }

  class Puente {
    @JavascriptInterface public void llave(String repo, String token) { Revisor.datos(Principal.this).edit().putString("repo", repo).putString("token", token).apply(); }
    @JavascriptInterface public void olvidar() { Revisor.datos(Principal.this).edit().clear().apply(); Widget.pintar(Principal.this); }
    @JavascriptInterface public void resumen(String json) { Widget.guardar(Principal.this, json); }
    @JavascriptInterface public boolean widget() {
      AppWidgetManager m = AppWidgetManager.getInstance(Principal.this);
      return m.isRequestPinAppWidgetSupported() && m.requestPinAppWidget(new ComponentName(Principal.this, Widget.class), null, null);
    }
    @JavascriptInterface public boolean activos() { return permitido() && Revisor.datos(Principal.this).getBoolean("activos", false); }
    @JavascriptInterface public void activar() { runOnUiThread(() -> { if (permitido()) probar(); else requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 1); }); }
  }
}
