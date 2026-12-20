using System;
using System.Collections.Generic;
using System.Linq;
using System.IO;
using System.Text;
using System.Printing;
using System.Windows;
using System.Windows.Documents;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Xps.Packaging;
using System.Web.Script.Serialization;
using System.Windows.Controls;

[assembly: System.Reflection.AssemblyTitle("纸境 · 打印中心")]
[assembly: System.Reflection.AssemblyProduct("Paperverse")]
[assembly: System.Reflection.AssemblyVersion("2.0.0.0")]
[assembly: System.Reflection.AssemblyFileVersion("2.0.0.0")]
namespace Paperverse {
  public class Request {
    public string name;
    public string side;
    public double w,h;
    public int sheets,copies,pages;
    public string mode;
  }
  // Read the print driver, including connected Windows network queues. Do not
  // return print job names, account names, ports or document paths.
  public static class Devices {
    static readonly EnumeratedPrintQueueTypes[] Types = { EnumeratedPrintQueueTypes.Local, EnumeratedPrintQueueTypes.Connections };
    static double Mm(double units){ return Math.Round(units*25.4/96,2); }
    static bool Virtual(PrintQueue q) {
      string s=(q.Name+" "+q.QueueDriver.Name+" "+q.QueuePort.Name).ToLowerInvariant();
      return new[]{"pdf","onenote","xps","portprompt:","file:","nul:","fax","virtual printer"}.Any(k=>s.Contains(k));
    }
    static bool Blocked(PrintQueue q){
      const PrintQueueStatus bad = PrintQueueStatus.Paused|PrintQueueStatus.Error|PrintQueueStatus.Offline|PrintQueueStatus.PaperJam|
        PrintQueueStatus.PaperOut|PrintQueueStatus.NotAvailable|PrintQueueStatus.DoorOpen|PrintQueueStatus.UserIntervention|
        PrintQueueStatus.NoToner|PrintQueueStatus.OutputBinFull|PrintQueueStatus.PaperProblem|PrintQueueStatus.PendingDeletion;
      return (q.QueueStatus & bad)!=0;
    }
    static object Summary(PrintQueue q) {
      return new {name=q.FullName, status=q.QueueStatus.ToString(),blocked=Blocked(q),count=q.NumberOfJobs,simulated=Virtual(q)};
    }
    public static object List() {
      using(var s=new LocalPrintServer()){
        var list=new List<object>();
        using(var queues=s.GetPrintQueues(Types))foreach(PrintQueue q in queues)using(q){
          try { q.Refresh();list.Add(Summary(q)); } catch { }
        }
        return new {printers=list};
      }
    }
    public static T With<T>(string name, Func<PrintQueue,T> action){
      using(var server=new LocalPrintServer())
      using(var queues=server.GetPrintQueues(Types)){
        foreach(PrintQueue q in queues)using(q){
          if(q.FullName!=name)continue;
          q.Refresh();return action(q);
        }
      }
      throw new InvalidOperationException("找不到已选打印机，请刷新设备列表。");
    }
    static object[] Jobs(PrintQueue q) {
      var jobs=new List<object>();
      try {
        using(var list=q.GetPrintJobInfoCollection())foreach(PrintSystemJobInfo j in list)using(j){
          jobs.Add(new {number=j.JobIdentifier,status=j.JobStatus.ToString(),pages=j.NumberOfPages,done=j.NumberOfPagesPrinted});
          if(jobs.Count>=12)break;
        }
      } catch { return null; }
      return jobs.ToArray();
    }
    public static object Detail(PrintQueue q,bool full){
      var state=Summary(q);var jobs=Jobs(q);
      if(!full)return new {device=state,jobs=jobs};
      var c=q.GetPrintCapabilities();
      return new {device=state,jobs=jobs,
        sides=c.DuplexingCapability.Select(d=>d.ToString()).ToArray(),
        paper=c.PageMediaSizeCapability.Where(m=>m.Width>0&&m.Height>0).Select(m=>new{w=Mm(m.Width.Value),h=Mm(m.Height.Value),label=m.PageMediaSizeName.ToString()}).ToArray()};
    }
    public static bool Matches(PageMediaSize m,Request r) {
      if(m==null||!m.Width.HasValue||!m.Height.HasValue)return false;
      double x=Mm(m.Width.Value),y=Mm(m.Height.Value);
      return Math.Abs(Math.Min(x,y)-Math.Min(r.w,r.h))<=0.6 && Math.Abs(Math.Max(x,y)-Math.Max(r.w,r.h))<=0.6;
    }
    public static PrintTicket Ticket(PrintQueue q,Request r){
      if(Blocked(q))throw new InvalidOperationException("设备当前无法接收打印，请检查纸盒和设备状态。");
      var c=q.GetPrintCapabilities();
      var size=c.PageMediaSizeCapability.FirstOrDefault(m=>Matches(m,r));
      if(size==null)throw new InvalidOperationException("驱动未列出所需纸型，请调整纸型或下载 PDF。");
      var flip=r.side=="short"?Duplexing.TwoSidedShortEdge:r.side=="long"?Duplexing.TwoSidedLongEdge:Duplexing.OneSided;
      if(r.side!="single"&&!c.DuplexingCapability.Contains(flip))throw new InvalidOperationException("驱动未确认该翻边模式，请用手动双面。");
      var orient=r.w>r.h?PageOrientation.Landscape:PageOrientation.Portrait;
      var delta=new PrintTicket{PageMediaSize=size,PageOrientation=orient,Duplexing=flip,CopyCount=1};
      if(c.PagesPerSheetCapability.Contains(1))delta.PagesPerSheet=1;
      if(c.PageScalingFactorRange!=null&&c.PageScalingFactorRange.MinimumScale<=100&&c.PageScalingFactorRange.MaximumScale>=100)delta.PageScalingFactor=100;
      var t=q.MergeAndValidatePrintTicket(q.DefaultPrintTicket,delta).ValidatedPrintTicket;
      if(!Matches(t.PageMediaSize,r)||t.PageOrientation!=orient||(t.CopyCount??1)!=1||(t.PagesPerSheet??1)!=1||(t.PageScalingFactor??100)!=100||
         (t.Duplexing??Duplexing.OneSided)!=flip)
        throw new InvalidOperationException("驱动调整了纸型、方向、份数或翻边，请改用系统打印。");
      return t;
    }
    public static object Submit(PrintQueue q,Request r,List<byte[]> images){
      if(Virtual(q))throw new InvalidOperationException("虚拟设备请使用系统打印或下载 PDF。");
      var t=Ticket(q,r);
      var doc=new Sheets(r,images);
      string description="打印机    "+q.FullName+"\n纸面        "+r.w+" × "+r.h+" mm\n方式        "+
        (r.side=="single"?"单面":r.side=="short"?"双面短边翻转":"双面长边翻转")+"\n数量        "+
        r.copies+" 份，共 "+r.sheets+" 张（"+r.pages+" 面）\n\n"+
        (r.mode=="sample"?"只试印第一份。":r.mode=="rest"?"首份已印，本次输出剩余份数。":r.mode=="gauge"?"仅打印一张校准纸。":"本次输出当前任务的全部份数。")+
        "\n请确认纸盒、材质和不可打印边缘，按实际大小输出。\n确认发送到这台打印机吗？";
      var result=System.Windows.Forms.MessageBox.Show(description,"纸境 2.0 · 最后确认",System.Windows.Forms.MessageBoxButtons.YesNo,
       System.Windows.Forms.MessageBoxIcon.Question,System.Windows.Forms.MessageBoxDefaultButton.Button2,System.Windows.Forms.MessageBoxOptions.DefaultDesktopOnly);
      if(result!=System.Windows.Forms.DialogResult.Yes)return new {sent=false};
      q.Refresh();t=Ticket(q,r);
      if(Virtual(q))throw new InvalidOperationException("设备已变化，请重新选择。");
      try {PrintQueue.CreateXpsDocumentWriter(q).Write(doc,t);}
      catch { throw new InvalidOperationException("提交过程异常，可能已有部分入队。请核对 Windows 队列和实物，勿直接重发。"); }
      return new {sent=true};
    }
  }
  public sealed class Sheets:DocumentPaginator {
    readonly List<byte[]> pages;
    readonly Size size;
    readonly int copies;
    public Sheets(Request r,List<byte[]> data){pages=data;copies=r.copies;size=new Size(r.w*96/25.4,r.h*96/25.4);}
    public override bool IsPageCountValid{get{return true;}}
    public override int PageCount{get{return pages.Count*copies;}}
    public override Size PageSize{get{return size;}set{}}
    public override IDocumentPaginatorSource Source{get{return null;}}
    public override DocumentPage GetPage(int n){
      if(n<0||n>=PageCount)return DocumentPage.Missing;
      var bitmap=new BitmapImage();
      using(var mem=new MemoryStream(pages[n%pages.Count],false)){
        bitmap.BeginInit();bitmap.StreamSource=mem;bitmap.CacheOption=BitmapCacheOption.OnLoad;bitmap.EndInit();bitmap.Freeze();
      }
      var visual=new DrawingVisual();
      var rect=new Rect(size);
      using(var dc=visual.RenderOpen())dc.DrawImage(bitmap,rect);
      return new DocumentPage(visual,size,rect,rect);
    }
    static int Number(byte[] bytes,int i){
      return (bytes[i]<<24)|(bytes[i+1]<<16)|(bytes[i+2]<<8)|bytes[i+3];
    }
    // Four-byte little-endian sizes, followed by UTF-8 job description and PNG faces.
    public static List<byte[]> Read(Stream stream,long length,out Request r) {
      const int limit=160*1024*1024;
      if(length<=4||length>limit)throw new InvalidOperationException("文稿过大，请分批或下载 PDF 打印。");
      var reader=new BinaryReader(stream);
      int head=reader.ReadInt32();
      if(head<=0||head>4096||head>length-4)throw new InvalidDataException();
      r=new JavaScriptSerializer().Deserialize<Request>(Encoding.UTF8.GetString(reader.ReadBytes(head)));
      if(r==null||String.IsNullOrWhiteSpace(r.name)||!(r.w>=80&&r.w<=500&&r.h>=80&&r.h<=500)||
         !new[]{"single","short","long"}.Contains(r.side)||!new[]{"sample","full","rest","gauge"}.Contains(r.mode)||
         r.copies<1||r.copies>999||r.sheets<1||r.sheets>2000||r.pages!=r.sheets*(r.side=="single"?1:2)||
         r.sheets%r.copies!=0||((r.mode=="sample"||r.mode=="gauge")&&r.copies!=1)||(r.mode=="gauge"&&r.sheets!=1))
        throw new InvalidDataException();
      long remaining=length-4-head;
      var images=new List<byte[]>();
      for(int i=0;i<r.pages/r.copies;i++){
        int size=reader.ReadInt32();remaining-=4;
        if(size<32||size>remaining||size>48*1024*1024)throw new InvalidDataException();
        var data=reader.ReadBytes(size);remaining-=size;
        if(data.Length!=size||Number(data,0)!=unchecked((int)0x89504e47)||Number(data,4)!=0x0d0a1a0a||
          Number(data,12)!=0x49484452||Math.Abs(Number(data,16)-r.w*240/25.4)>2||Math.Abs(Number(data,20)-r.h*240/25.4)>2)
          throw new InvalidDataException();
        images.Add(data);
      }
      if(remaining!=0)throw new InvalidDataException();
      return images;
    }
    #if TEST
    // File-only integration check. Does not call a system print queue.
    public static void Proof(string input,string output){
      Request r;List<byte[]> pages;
      using(var stream=File.OpenRead(input))pages=Read(stream,stream.Length,out r);
      using(var file=new XpsDocument(output,FileAccess.Write)){
        XpsDocument.CreateXpsDocumentWriter(file).Write(new Sheets(r,pages));
      }
    }
    #endif
  }
}
