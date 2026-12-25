package com.projetomoto1.app;

import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayOutputStream;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

/**
 * PROJETO MOTO 1 — app Android.
 * Sobe um servidor HTTP local (127.0.0.1) servindo os arquivos do jogo
 * que estão em assets/game, e abre o jogo no WebView.
 * Servir via HTTP evita o bloqueio de CORS de módulos JS em file://.
 */
public class MainActivity extends Activity {

    private WebView webView;
    private ServerSocket serverSocket;
    private volatile boolean running = true;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION);

        webView = new WebView(this);
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        String ua = s.getUserAgentString();
        s.setUserAgentString(ua + " ProjetoMoto1App/1.0");

        webView.setWebViewClient(new WebViewClient());
        webView.setWebChromeClient(new WebChromeClient());
        setContentView(webView);

        final int port = startLocalServer();
        webView.loadUrl("http://127.0.0.1:" + port + "/game.html");
    }

    private int startLocalServer() {
        try {
            serverSocket = new ServerSocket(0, 8, java.net.InetAddress.getByName("127.0.0.1"));
            final int port = serverSocket.getLocalPort();
            Thread t = new Thread(() -> {
                while (running) {
                    try {
                        final Socket client = serverSocket.accept();
                        new Thread(() -> handle(client)).start();
                    } catch (IOException e) {
                        if (running) { /* cliente desconectou; continua */ }
                    }
                }
            });
            t.setDaemon(true);
            t.start();
            return port;
        } catch (IOException e) {
            throw new RuntimeException("Falha ao iniciar servidor local do jogo", e);
        }
    }

    private void handle(Socket client) {
        try {
            InputStream in = client.getInputStream();
            StringBuilder req = new StringBuilder();
            int b;
            // lê só a primeira linha (método + caminho)
            while ((b = in.read()) != -1) {
                if (b == '\n') break;
                if (b != '\r') req.append((char) b);
                if (req.length() > 2048) break;
            }
            String[] parts = req.toString().split(" ");
            String path = parts.length >= 2 ? parts[1] : "/";
            if (path.equals("/") || path.isEmpty()) path = "/game.html";
            int q = path.indexOf('?');
            if (q >= 0) path = path.substring(0, q);
            path = path.replace("..", "");
            if (path.startsWith("/")) path = path.substring(1);
            if (path.isEmpty()) path = "game.html";

            String assetPath = "game/" + path;
            InputStream asset;
            try {
                asset = getAssets().open(assetPath);
            } catch (FileNotFoundException e) {
                writeResponse(client, 404, "text/plain; charset=utf-8",
                        ("Nao encontrado: " + path).getBytes(StandardCharsets.UTF_8));
                return;
            }
            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = asset.read(buf)) != -1) baos.write(buf, 0, n);
            asset.close();
            writeResponse(client, 200, mimeFor(path), baos.toByteArray());
        } catch (IOException ignored) {
        } finally {
            try { client.close(); } catch (IOException ignored) {}
        }
    }

    private void writeResponse(Socket client, int code, String mime, byte[] body) throws IOException {
        OutputStream out = client.getOutputStream();
        String head = "HTTP/1.1 " + code + (code == 200 ? " OK" : " Not Found") + "\r\n"
                + "Content-Type: " + mime + "\r\n"
                + "Content-Length: " + body.length + "\r\n"
                + "Cache-Control: no-cache\r\n"
                + "Connection: close\r\n\r\n";
        out.write(head.getBytes(StandardCharsets.UTF_8));
        out.write(body);
        out.flush();
    }

    private String mimeFor(String path) {
        String p = path.toLowerCase(Locale.ROOT);
        if (p.endsWith(".html")) return "text/html; charset=utf-8";
        if (p.endsWith(".js")) return "text/javascript; charset=utf-8";
        if (p.endsWith(".mjs")) return "text/javascript; charset=utf-8";
        if (p.endsWith(".css")) return "text/css; charset=utf-8";
        if (p.endsWith(".json") || p.endsWith(".webmanifest")) return "application/json; charset=utf-8";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".ico")) return "image/x-icon";
        return "application/octet-stream";
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            finish();
        }
    }

    @Override
    protected void onDestroy() {
        running = false;
        try { if (serverSocket != null) serverSocket.close(); } catch (IOException ignored) {}
        if (webView != null) webView.destroy();
        super.onDestroy();
    }
}
