package dto;

/*carregar dinamicamente os <select> 
 * de Tipo de Movimentação e Status direto do banco:*/

public class OpcaoRecebimentoDTO {
    private int id;
    private String codigo;
    private String descricao;
    private String direcaoPadrao; // usado nos tipos

    public OpcaoRecebimentoDTO() {}
    
    public OpcaoRecebimentoDTO(int id, String codigo, String descricao) {
        this(id, codigo, descricao, null);
    }

    public OpcaoRecebimentoDTO(int id, String codigo, String descricao, String direcaoPadrao) {
        this.id = id;
        this.codigo = codigo;
        this.descricao = descricao;
        this.direcaoPadrao = direcaoPadrao;
    }

    public int getId() { return id; }
    public void setId(int id) { this.id = id; }
    public String getCodigo() { return codigo; }
    public void setCodigo(String codigo) { this.codigo = codigo; }
    public String getDescricao() { return descricao; }
    public void setDescricao(String descricao) { this.descricao = descricao; }
    public String getDirecaoPadrao() { return direcaoPadrao; }
    public void setDirecaoPadrao(String direcaoPadrao) { this.direcaoPadrao = direcaoPadrao; }
}
