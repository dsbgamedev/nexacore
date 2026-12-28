package model;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Date;

/**
 * Entidade de domínio que representa um lançamento de frete na tabela {@code frete}.
 * Carrega os dados principais usados pelo CRUD/JSON, o nome resolvido da transportadora
 * para exibição e auditoria, a filial de origem e campos auxiliares para formatação JSTL.
 */
public class Frete {
    
	// Identificador primário do registro
    private Integer id; 
    
    // Data e hora do lançamento no padrão Java 8+ (usados em DAOs e serialização Gson)
    private LocalDate dataLancamento;
    private LocalTime horaLancamento;
   
    // Campos auxiliares em java.util.Date para compatibilidade com <fmt:formatDate> em JSP
    private Date dataLancamentoJsp;
    private Date horaLancamentoJsp;
    
    // Chave estrangeira obrigatória da transportadora e número da nota fiscal
    private int idTransportadora; // FK - Obrigatória
    private String notaFiscal;
    
    // Wrappers numéricos para permitir null em campos opcionais vindos do banco/JSON
    private Integer volume; 
    private Double pesoLiquido; 
    private Double valorNf;     
    private String observacao;
    
    // Origem (empresa/unidade) e destino (cliente) do frete
    private String nomeEmpresa; 
    private String nomeCliente;
    private Double valorFrete;      
   
    // Campo derivado de JOIN/consulta para exibição e snapshots de auditoria
    private String nomeTransportadora; 
    
    // Filial/unidade vinculada ao lançamento (ex.: Filial 6 ou Matriz 7)
    private Integer idFilial;
    
    // Percentual aplicado no cálculo do frete (ex.: regra de 2% na Matriz)
    private Double porcentagemFrete;
    
    public Frete() {
    }
    
    // Construtor completo com os campos persistidos e de regra de filial
    public Frete(Integer id, LocalDate dataLancamento, LocalTime horaLancamento, int idTransportadora,
                 String notaFiscal, Integer volume, Double pesoLiquido, Double valorNf, String observacao, // Volume alterado aqui
                 String nomeEmpresa, String nomeCliente, Double valorFrete, Integer idFilial, Double porcentagemFrete) { 
        this.id = id;
        this.dataLancamento = dataLancamento;
        this.horaLancamento = horaLancamento;
        this.idTransportadora = idTransportadora;
        this.notaFiscal = notaFiscal;
        this.volume = volume;
        this.pesoLiquido = pesoLiquido;
        this.valorNf = valorNf;
        this.observacao = observacao;
        this.nomeEmpresa = nomeEmpresa;
        this.nomeCliente = nomeCliente;   
        this.valorFrete = valorFrete;
        this.idFilial = idFilial; // Adicionado
        this.porcentagemFrete = porcentagemFrete; // Adicionado
    }
    
	// --- Getters e Setters ---
    
    
	public Integer getId() { return id; }
	public void setId(Integer id) { this.id = id; }
	
	public LocalDate getDataLancamento() { return dataLancamento; }
	public void setDataLancamento(LocalDate dataLancamento) { this.dataLancamento = dataLancamento; }
	
	 // --- GETTERS & SETTERS PARA OS NOVOS CAMPOS JSP ---
	public Integer getIdFilial() { return idFilial; }
    public void setIdFilial(Integer idFilial) { this.idFilial = idFilial; }
    
    // Auxiliares exclusivos para formatação JSTL no JSP
    public Date getDataLancamentoJsp() { return dataLancamentoJsp; }
    public void setDataLancamentoJsp(Date dataLancamentoJsp) { this.dataLancamentoJsp = dataLancamentoJsp; }

    public Date getHoraLancamentoJsp() { return horaLancamentoJsp; }
    public void setHoraLancamentoJsp(Date horaLancamentoJsp) { this.horaLancamentoJsp = horaLancamentoJsp; }
    
    public Double getPorcentagemFrete() { return porcentagemFrete; }
    public void setPorcentagemFrete(Double porcentagemFrete) { this.porcentagemFrete = porcentagemFrete; }
	
	public LocalTime getHoraLancamento() { return horaLancamento; }
	public void setHoraLancamento(LocalTime horaLancamento) { this.horaLancamento = horaLancamento; }
	
	public int getIdTransportadora() { return idTransportadora; }
	public void setIdTransportadora(int idTransportadora) { this.idTransportadora = idTransportadora; }
	
	public String getNotaFiscal() { return notaFiscal; }
	public void setNotaFiscal(String notaFiscal) { this.notaFiscal = notaFiscal; }
	
	// GETTER E SETTER CORRIGIDOS PARA Integer
	public Integer getVolume() { return volume; }
	public void setVolume(Integer volume) { this.volume = volume; }
	
	public Double getPesoLiquido() { return pesoLiquido; }
	public void setPesoLiquido(Double pesoLiquido) { this.pesoLiquido = pesoLiquido; }
	
	public Double getValorNf() { return valorNf; }
	public void setValorNf(Double valorNf) { this.valorNf = valorNf; }
	
	public String getObservacao() { return observacao; }
	public void setObservacao(String observacao) { this.observacao = observacao; }
	
    public String getNomeEmpresa() { return nomeEmpresa; }
    public void setNomeEmpresa(String nomeEmpresa) { this.nomeEmpresa = nomeEmpresa; }
    
    public String getNomeCliente() { return nomeCliente; }
    public void setNomeCliente(String nomeCliente) { this.nomeCliente = nomeCliente; }
        
    public Double getValorFrete() { return valorFrete; }
    public void setValorFrete(Double valorFrete) { this.valorFrete = valorFrete; }
    
    public String getNomeTransportadora() { return nomeTransportadora; }
    public void setNomeTransportadora(String nomeTransportadora) { this.nomeTransportadora = nomeTransportadora; }

    // Representação textual usada em logs e rastreamento de objetos
	@Override
	public String toString() {
		return "Frete [id=" + id + ", idFilial=" + idFilial +", dataLancamento=" + dataLancamento + ", horaLancamento=" + horaLancamento
				+ ", idTransportadora=" + idTransportadora + ", notaFiscal=" + notaFiscal + ", volume=" + volume
				+ ", pesoLiquido=" + pesoLiquido + ", valorNf=" + valorNf + ", observacao=" + observacao 
                + ", nomeEmpresa=" + nomeEmpresa + ", nomeCliente=" + nomeCliente + ", valorFrete=" + valorFrete
                + ", nomeTransportadora=" + nomeTransportadora + ", porcentagemFrete=" + porcentagemFrete + "]";
	} 
}