using System;
using System.Drawing;
using System.Windows.Forms;
using System.IO;
using System.Collections.Generic;
using System.Web.Script.Serialization;

namespace CamofoxInstaller
{
    public class InstallerForm : Form
    {
        private CheckBox chkClaude;
        private CheckBox chkCline;
        private CheckBox chkAntigravity;
        private Button btnInstall;
        private Button btnUninstall;
        private Label lblStatus;

        public InstallerForm()
        {
            this.Text = "Camofox MCP Server Installer";
            this.Size = new Size(400, 300);
            this.StartPosition = FormStartPosition.CenterScreen;
            this.FormBorderStyle = FormBorderStyle.FixedDialog;
            this.MaximizeBox = false;

            Label lblInfo = new Label();
            lblInfo.Text = "Select the tools you want to configure with Camofox MCP:";
            lblInfo.Location = new Point(20, 20);
            lblInfo.AutoSize = true;
            this.Controls.Add(lblInfo);

            chkClaude = new CheckBox();
            chkClaude.Text = "Claude Desktop / Claude Code";
            chkClaude.Location = new Point(40, 60);
            chkClaude.AutoSize = true;
            this.Controls.Add(chkClaude);

            chkCline = new CheckBox();
            chkCline.Text = "VS Code (Cline)";
            chkCline.Location = new Point(40, 90);
            chkCline.AutoSize = true;
            this.Controls.Add(chkCline);

            chkAntigravity = new CheckBox();
            chkAntigravity.Text = "Antigravity";
            chkAntigravity.Location = new Point(40, 120);
            chkAntigravity.AutoSize = true;
            this.Controls.Add(chkAntigravity);

            btnInstall = new Button();
            btnInstall.Text = "Install";
            btnInstall.Location = new Point(80, 180);
            btnInstall.Size = new Size(100, 35);
            btnInstall.Click += new EventHandler(BtnInstall_Click);
            this.Controls.Add(btnInstall);

            btnUninstall = new Button();
            btnUninstall.Text = "Uninstall";
            btnUninstall.Location = new Point(200, 180);
            btnUninstall.Size = new Size(100, 35);
            btnUninstall.Click += new EventHandler(BtnUninstall_Click);
            this.Controls.Add(btnUninstall);

            lblStatus = new Label();
            lblStatus.Text = "";
            lblStatus.Location = new Point(20, 230);
            lblStatus.Size = new Size(350, 20);
            lblStatus.ForeColor = Color.Green;
            this.Controls.Add(lblStatus);
        }

        private void BtnInstall_Click(object sender, EventArgs e)
        {
            try
            {
                btnInstall.Enabled = false;
                lblStatus.Text = "Installing...";
                lblStatus.ForeColor = Color.Black;

                string currentDir = AppDomain.CurrentDomain.BaseDirectory;
                string mcpScriptPath = Path.Combine(currentDir, "mcp-server.js");

                if (!File.Exists(mcpScriptPath))
                {
                    MessageBox.Show("Could not find mcp-server.js in the current directory.\nPlease run this installer from the camofox-browser folder.", "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
                    btnInstall.Enabled = true;
                    lblStatus.Text = "";
                    return;
                }

                // Node command info
                var mcpConfig = new Dictionary<string, object>
                {
                    { "command", "node" },
                    { "args", new string[] { mcpScriptPath } }
                };

                int successCount = 0;

                if (chkClaude.Checked)
                {
                    string path = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), @"Claude\claude_desktop_config.json");
                    if (UpdateJsonConfig(path, mcpConfig)) successCount++;
                }

                if (chkCline.Checked)
                {
                    string path = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), @"Code\User\globalStorage\saoudrizwan.claude-dev\settings\cline_mcp_settings.json");
                    if (UpdateJsonConfig(path, mcpConfig)) successCount++;
                }

                if (chkAntigravity.Checked)
                {
                    string path = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), @".gemini\config\mcp_config.json");
                    if (UpdateJsonConfig(path, mcpConfig)) successCount++;
                }

                lblStatus.Text = string.Format("Successfully installed to {0} tools!", successCount);
                lblStatus.ForeColor = Color.Green;
                MessageBox.Show(string.Format("Successfully configured {0} tools.", successCount), "Success", MessageBoxButtons.OK, MessageBoxIcon.Information);
            }
            catch (Exception ex)
            {
                MessageBox.Show(string.Format("An error occurred:\n{0}", ex.Message), "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
                lblStatus.Text = "Installation failed.";
                lblStatus.ForeColor = Color.Red;
            }
            finally
            {
                btnInstall.Enabled = true;
            }
        }

        private bool UpdateJsonConfig(string filePath, Dictionary<string, object> newServerConfig)
        {
            JavaScriptSerializer serializer = new JavaScriptSerializer();
            Dictionary<string, object> root = new Dictionary<string, object>();

            try
            {
                if (File.Exists(filePath))
                {
                    string json = File.ReadAllText(filePath);
                    var deserialized = serializer.Deserialize<Dictionary<string, object>>(json);
                    if (deserialized != null)
                    {
                        root = deserialized;
                    }
                }
                else
                {
                    // Create directory if it doesn't exist
                    string dir = Path.GetDirectoryName(filePath);
                    if (!Directory.Exists(dir))
                    {
                        Directory.CreateDirectory(dir);
                    }
                }

                if (!root.ContainsKey("mcpServers"))
                {
                    root["mcpServers"] = new Dictionary<string, object>();
                }

                var mcpServers = root["mcpServers"] as Dictionary<string, object>;
                if (mcpServers == null)
                {
                    // In case mcpServers is present but not a dict
                    mcpServers = new Dictionary<string, object>();
                    root["mcpServers"] = mcpServers;
                }

                mcpServers["camofox-browser"] = newServerConfig;

                string newJson = serializer.Serialize(root);
                
                // Pretty print the JSON since JavaScriptSerializer doesn't natively do it
                newJson = newJson.Replace("{\"", "{\n  \"");
                newJson = newJson.Replace(",\"", ",\n  \"");
                newJson = newJson.Replace("}}", "}\n}");
                
                File.WriteAllText(filePath, newJson);
                return true;
            }
            catch (Exception ex)
            {
                MessageBox.Show(string.Format("Failed to update config at:\n{0}\n\nReason: {1}", filePath, ex.Message), "Warning", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return false;
            }
        }

        private void BtnUninstall_Click(object sender, EventArgs e)
        {
            try
            {
                btnUninstall.Enabled = false;
                lblStatus.Text = "Uninstalling...";
                lblStatus.ForeColor = Color.Black;

                int successCount = 0;

                if (chkClaude.Checked)
                {
                    string path = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), @"Claude\claude_desktop_config.json");
                    if (RemoveFromJsonConfig(path)) successCount++;
                }

                if (chkCline.Checked)
                {
                    string path = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), @"Code\User\globalStorage\saoudrizwan.claude-dev\settings\cline_mcp_settings.json");
                    if (RemoveFromJsonConfig(path)) successCount++;
                }

                if (chkAntigravity.Checked)
                {
                    string path = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), @".gemini\config\mcp_config.json");
                    if (RemoveFromJsonConfig(path)) successCount++;
                }

                lblStatus.Text = string.Format("Successfully uninstalled from {0} tools!", successCount);
                lblStatus.ForeColor = Color.Green;
                MessageBox.Show(string.Format("Successfully removed from {0} tools.", successCount), "Success", MessageBoxButtons.OK, MessageBoxIcon.Information);
            }
            catch (Exception ex)
            {
                MessageBox.Show(string.Format("An error occurred:\n{0}", ex.Message), "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
                lblStatus.Text = "Uninstallation failed.";
                lblStatus.ForeColor = Color.Red;
            }
            finally
            {
                btnUninstall.Enabled = true;
            }
        }

        private bool RemoveFromJsonConfig(string filePath)
        {
            if (!File.Exists(filePath)) return true; // Already not there

            JavaScriptSerializer serializer = new JavaScriptSerializer();
            try
            {
                string json = File.ReadAllText(filePath);
                var root = serializer.Deserialize<Dictionary<string, object>>(json);
                if (root != null && root.ContainsKey("mcpServers"))
                {
                    var mcpServers = root["mcpServers"] as Dictionary<string, object>;
                    if (mcpServers != null && mcpServers.ContainsKey("camofox-browser"))
                    {
                        mcpServers.Remove("camofox-browser");
                        string newJson = serializer.Serialize(root);
                        
                        newJson = newJson.Replace("{\"", "{\n  \"");
                        newJson = newJson.Replace(",\"", ",\n  \"");
                        newJson = newJson.Replace("}}", "}\n}");
                        
                        File.WriteAllText(filePath, newJson);
                        return true;
                    }
                }
                return true; // Wasn't there anyway
            }
            catch (Exception ex)
            {
                MessageBox.Show(string.Format("Failed to remove config at:\n{0}\n\nReason: {1}", filePath, ex.Message), "Warning", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return false;
            }
        }

        [STAThread]
        static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new InstallerForm());
        }
    }
}
