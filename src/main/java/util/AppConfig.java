package util;

import jakarta.servlet.http.HttpServletRequest;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Properties;

public class AppConfig {
    private static final String DEFAULT_CONFIG_FILE = "C:\\nexacore\\config.properties";
    private static final String DEFAULT_UPLOAD_DIR = "C:\\uploads_nexacore";

    private static String resolveConfigFilePath() {
        String propPath = System.getProperty("nexacore.config.file");
        if (propPath != null && !propPath.isBlank()) {
            return propPath.trim();
        }
        String envPath = System.getenv("NEXACORE_CONFIG_FILE");
        if (envPath != null && !envPath.isBlank()) {
            return envPath.trim();
        }
        return DEFAULT_CONFIG_FILE;
    }

    private static Properties loadExternalProperties() {
        Properties props = new Properties();
        String path = resolveConfigFilePath();
        File file = new File(path);
        if (!file.exists() || !file.isFile()) {
            return props;
        }
        try (InputStream in = new FileInputStream(file)) {
            props.load(in);
        } catch (IOException e) {
            System.err.println("[AppConfig] Falha ao ler arquivo de configuracao em " + path + ": " + e.getMessage());
        }
        return props;
    }

    private static String getPropertyValue(String sysKey, String envKey, String propKey, Properties fileProps) {
        String val = System.getProperty(sysKey);
        if (val != null && !val.isBlank()) {
            return val.trim();
        }
        if (envKey != null) {
            val = System.getenv(envKey);
            if (val != null && !val.isBlank()) {
                return val.trim();
            }
        }
        if (fileProps != null && propKey != null) {
            val = fileProps.getProperty(propKey);
            if (val != null && !val.isBlank()) {
                return val.trim();
            }
        }
        return null;
    }

    public static String getBaseUrl(HttpServletRequest request) {
        Properties props = loadExternalProperties();
        String configuredUrl = getPropertyValue("app.base.url", "APP_BASE_URL", "app.base.url", props);

        if (configuredUrl != null && !configuredUrl.isBlank()) {
            return normalizeBaseUrl(configuredUrl);
        }

        if (request != null) {
            String scheme = request.getScheme();
            String serverName = request.getServerName();
            int serverPort = request.getServerPort();
            String contextPath = request.getContextPath();

            String portPart = (serverPort == 80 || serverPort == 443) ? "" : ":" + serverPort;
            return normalizeBaseUrl(scheme + "://" + serverName + portPart + contextPath);
        }

        return "";
    }

    public static String getUploadDir() {
        Properties props = loadExternalProperties();
        String dir = getPropertyValue("nexacore.upload.dir", "NEXACORE_UPLOAD_DIR", "app.upload.dir", props);

        if (dir == null || dir.isBlank()) {
            dir = DEFAULT_UPLOAD_DIR;
        }

        String normalized = dir.trim().replace("/", File.separator).replace("\\", File.separator);
        if (!normalized.endsWith(File.separator)) {
            normalized += File.separator;
        }
        return normalized;
    }

    private static String normalizeBaseUrl(String url) {
        return url.trim().replaceAll("/+$", "");
    }
}