using System;
using System.Text;
using System.Threading;
using System.Reflection;
using System.IO;
using System.Net;
using System.Drawing;
using System.Windows.Forms;
using System.Diagnostics;
using System.Web.Script.Serialization;

namespace Paperverse {
  static class Host {
    static readonly HttpListener listener = new HttpListener();
    static readonly string key=Guid.NewGuid().ToString("N");
    static string home,origin;
    static byte[] html;
    static NotifyIcon tray;
    static Control ui;
    static volatile bool printing=false;
    static EventWaitHandle reopen;
    static RegisteredWaitHandle watcher;
    static void Reply(HttpListenerContext c,int code,object data) {
      var bytes=Encoding.UTF8.GetBytes(new JavaScriptSerializer().Serialize(data));
      c.Response.StatusCode=code;c.Response.ContentType="application/json; charset=utf-8";c.Response.ContentLength64=bytes.Length;
      c.Response.OutputStream.Write(bytes,0,bytes.Length);
    }
    static void Serve(HttpListenerContext c){
      var r=c.Request;
      var res=c.Response;
      res.Headers["Cache-Control"]="no-store";res.Headers["X-Frame-Options"]="DENY";
      res.Headers["X-Content-Type-Options"]="nosniff";res.Headers["Referrer-Policy"]="no-referrer";
      if(!IPAddress.IsLoopback(r.RemoteEndPoint.Address)||r.UserHostName!=r.Url.Authority||r.Url.GetLeftPart(UriPartial.Authority)!=origin){
        Reply(c,403,new {error="仅供本机工作台使用。"});return;
      }
      if(r.HttpMethod=="GET"&&r.Url.AbsolutePath=="/"){
        res.ContentType="text/html; charset=utf-8";res.ContentLength64=html.Length;res.OutputStream.Write(html,0,html.Length);return;
      }
      if(r.HttpMethod!="POST"||r.Headers["Origin"]!=origin||r.Headers["X-Paperverse"]!=key){
        Reply(c,403,new {error="请从本机版启动纸境。"});return;
      }
      string path=r.Url.AbsolutePath;
      if(path=="/device/submit"){
        Request description;var images=Sheets.Read(r.InputStream,r.ContentLength64,out description);
        #if TEST
        Reply(c,400,new {error="测试版不会向打印机发送任务。"});return;
        #else
        printing=true;
        try{Reply(c,200,Devices.With(description.name,q=>Devices.Submit(q,description,images)));}
        finally{printing=false;}
        return;
        #endif
      }
      if(r.ContentLength64<0||r.ContentLength64>4096){Reply(c,400,new {error="请重新选择设备。"});return;}
      switch(path){
        case "/device/list":Reply(c,200,Devices.List());break;
        case "/device/status":
        case "/device/detail":
          string name;
          using(var input=new StreamReader(r.InputStream,Encoding.UTF8))name=input.ReadToEnd();
          Reply(c,200,Devices.With(name,q=>Devices.Detail(q,path=="/device/detail")));break;
        case "/device/exit":
          Reply(c,200,new {ok=true});res.Close();if(ui!=null)ui.BeginInvoke(new Action(Application.Exit));else listener.Stop();break;
        default:Reply(c,404,new {error="该功能请使用工程内的启动程序。"});break;
      }
    }
    static void Listen(){
      while(listener.IsListening){
        HttpListenerContext c;
        try{c=listener.GetContext();}catch{return;}
        try{Serve(c);}
        catch(Exception e){
          try {Reply(c,400,new {error=e is InvalidOperationException?e.Message:"无法核实设备或打印数据。请检查 Windows 打印服务，或使用系统打印。"});}catch{}
        } finally{try{c.Response.Close();}catch{}}
      }
    }
    static void Launch(){
      try{Process.Start(new ProcessStartInfo(home){UseShellExecute=true});}
      catch{MessageBox.Show("请在浏览器打开 "+home,"纸境 2.0");}
    }
    static void Start(string[] args){
      bool test=false;
      #if TEST
      test=args.Length==1&&args[0]=="--test-server";
      #endif
      {
        bool owner;
        reopen=new EventWaitHandle(false,EventResetMode.AutoReset,test?@"Local\Paperverse20TestRun":@"Local\Paperverse20Reopen",out owner);
        if(!owner){reopen.Set();reopen.Dispose();return;}
      }
      for(int port=42731;port<42751;port++){
        origin="http://127.0.0.1:"+port;home=origin+"/";
        listener.Prefixes.Clear();listener.Prefixes.Add(home);
        try {listener.Start();break;}catch(HttpListenerException){if(port==42750)throw;}
      }
      using(var input=new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream("desk"),Encoding.UTF8)){
        html=Encoding.UTF8.GetBytes(input.ReadToEnd().Replace("<head>","<head><meta name=\"pv-bridge\" content=\""+key+"\">"));
      }
      Application.EnableVisualStyles();
      ui=new Control();var handle=ui.Handle;
      var menu=new ContextMenuStrip();
      menu.Items.Add("打开打印工作台",null,(o,e)=>Launch());
      menu.Items.Add("退出纸境打印服务",null,(o,e)=>{
        if(printing)MessageBox.Show("请先完成或取消 Windows 打印确认，待提交结束后再退出。","纸境");
        else Application.Exit();
      });
      tray=new NotifyIcon{Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath),Text="纸境 2.0 · 打印中心",ContextMenuStrip=menu,Visible=!test};
      tray.DoubleClick+=(o,e)=>Launch();
      var thread=new Thread(Listen){IsBackground=true};
      thread.SetApartmentState(ApartmentState.STA);thread.Start();
      watcher=ThreadPool.RegisterWaitForSingleObject(reopen,(state,timedOut)=>{if(!ui.IsDisposed)ui.BeginInvoke(new Action(Launch));},null,Timeout.Infinite,false);
      try{if(test){Console.WriteLine(home);Console.Out.Flush();}else Launch();Application.Run();}
      finally{watcher.Unregister(null);reopen.Dispose();tray.Visible=false;tray.Dispose();menu.Dispose();ui.Dispose();}
    }
    [STAThread] static int Main(string[] args){
      try{
        #if TEST
        if(args.Length==3&&args[0]=="--proof"){Sheets.Proof(args[1],args[2]);return 0;}
        if(args.Length==1&&args[0]=="--ticket-test"){
          var test=new Request{name="Microsoft Print to PDF",side="single",w=297,h=210};
          var t=Devices.With(test.name,q=>Devices.Ticket(q,test));
          Console.WriteLine(t.PageMediaSize+" "+t.PageOrientation);return 0;
        }
        if(args.Length==1&&args[0]=="--self-test"){
          Console.WriteLine(new JavaScriptSerializer().Serialize(Devices.List()));return 0;
        }
        #endif
        #if !TEST
        args=new string[0];
        #endif
        Start(args);return 0;
      }catch(Exception ex){
        if(args.Length==0)MessageBox.Show("本机打印组件无法启动。可打开纸境.html 使用系统打印。\n"+ex.Message,"纸境");
        else Console.Error.WriteLine(ex);
        return 1;
      }finally{if(listener.IsListening)listener.Close();}
    }
  }
}

