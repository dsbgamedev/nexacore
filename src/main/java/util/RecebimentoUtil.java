package util;

import java.math.BigDecimal;
import java.sql.Date;
import java.time.LocalDate;
import java.util.Set;
import java.util.UUID;

public final class RecebimentoUtil {

    private static final Set<String> TIPOS_EMITIDA = Set.of(
            "DEV_EMITIDA",
            "GARANTIA_EMITIDA",
            "PEDIDO_CROSS_EMITIDO"
    );

    private RecebimentoUtil() {
    }

    public static String trimToNull(String valor) {
        if (valor == null) return null;
        String limpo = valor.trim();
        return limpo.isEmpty() ? null : limpo;
    }

    public static int parseIntOrDefault(String valor, int padrao) {
        try {
            return Integer.parseInt(valor.trim());
        } catch (Exception e) {
            return padrao;
        }
    }

    public static long parseLongOrZero(String valor) {
        try {
            return Long.parseLong(valor.trim());
        } catch (Exception e) {
            return 0L;
        }
    }

    public static LocalDate parseLocalDateOrNull(String valor) {
        String limpo = trimToNull(valor);
        if (limpo == null) return null;
        try {
            return LocalDate.parse(limpo);
        } catch (Exception e) {
            return null;
        }
    }

    public static Date toSqlDate(LocalDate data) {
        return data == null ? null : Date.valueOf(data);
    }

    public static LocalDate toLocalDate(Date data) {
        return data == null ? null : data.toLocalDate();
    }

    public static BigDecimal parseBigDecimalOrZero(String valor) {
        String limpo = trimToNull(valor);
        if (limpo == null) return BigDecimal.ZERO;
        try {
            return new BigDecimal(limpo.replace(",", "."));
        } catch (Exception e) {
            return BigDecimal.ZERO;
        }
    }

    public static String resolverDirecao(String direcaoInformada, String tipoMovimentacao) {
        String dir = trimToNull(direcaoInformada);
        if ("RECEBIDA".equalsIgnoreCase(dir) || "EMITIDA".equalsIgnoreCase(dir)) {
            return dir.toUpperCase();
        }
        return TIPOS_EMITIDA.contains(tipoMovimentacao) ? "EMITIDA" : "RECEBIDA";
    }

    public static String gerarNomeArquivoSeguro(String nomeOriginal) {
        String base = (nomeOriginal == null || nomeOriginal.isBlank()) ? "foto.jpg" : nomeOriginal;
        String limpo = base.replaceAll("[^a-zA-Z0-9._-]", "_");
        return UUID.randomUUID() + "_" + limpo;
    }
}
