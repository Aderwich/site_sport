import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Path;
import java.io.IOException;

// Optional Java 17 entry point. The Python application handles the data and pages.
public class Gateway {
    public static void main(String[] args) throws Exception {
        String python = System.getenv().getOrDefault("PYTHON", "python");
        Process backend = new ProcessBuilder(python, "server.py", "8001")
            .directory(Path.of(".").toFile()).inheritIO().start();
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 8000), 0);
        HttpClient client = HttpClient.newHttpClient();
        server.createContext("/", exchange -> {
            try {
                URI target = URI.create("http://127.0.0.1:8001" + exchange.getRequestURI());
                byte[] body = exchange.getRequestBody().readAllBytes();
                HttpRequest.Builder request = HttpRequest.newBuilder(target)
                    .method(exchange.getRequestMethod(), HttpRequest.BodyPublishers.ofByteArray(body));
                exchange.getRequestHeaders().getFirst("Content-Type");
                String type = exchange.getRequestHeaders().getFirst("Content-Type");
                if (type != null) request.header("Content-Type", type);
                HttpResponse<byte[]> response = client.send(request.build(), HttpResponse.BodyHandlers.ofByteArray());
                response.headers().firstValue("content-type").ifPresent(v -> exchange.getResponseHeaders().set("Content-Type", v));
                exchange.sendResponseHeaders(response.statusCode(), response.body().length);
                exchange.getResponseBody().write(response.body());
            } catch (Exception e) {
                try { exchange.sendResponseHeaders(502, -1); } catch (IOException ignored) {}
            } finally { exchange.close(); }
        });
        Runtime.getRuntime().addShutdownHook(new Thread(() -> { server.stop(0); backend.destroy(); }));
        server.start();
        System.out.println("FAVVD Java : http://127.0.0.1:8000");
    }
}
