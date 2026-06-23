using System;
using System.IO;
using System.Collections.Generic;
using System.Web.Script.Serialization;

namespace CamofoxInstallerTest
{
    public class Tester
    {
        public static void Main()
        {
            string testPath = "test_config.json";
            
            // Create dummy JSON
            File.WriteAllText(testPath, "{\"mcpServers\": {\"existing\": {}}}");

            var mcpConfig = new Dictionary<string, object>
            {
                { "command", "node" },
                { "args", new string[] { "dummy-path" } }
            };

            bool success = UpdateJsonConfig(testPath, mcpConfig);
            if (!success) {
                Console.WriteLine("FAIL: UpdateJsonConfig returned false");
                return;
            }

            string updated = File.ReadAllText(testPath);
            Console.WriteLine(updated);
            if (updated.Contains("camofox-browser") && updated.Contains("dummy-path")) {
                Console.WriteLine("PASS: JSON was correctly modified.");
            } else {
                Console.WriteLine("FAIL: JSON modification incorrect.");
            }

            File.Delete(testPath);
        }

        private static bool UpdateJsonConfig(string filePath, Dictionary<string, object> newServerConfig)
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
                
                if (!root.ContainsKey("mcpServers"))
                {
                    root["mcpServers"] = new Dictionary<string, object>();
                }

                var mcpServers = root["mcpServers"] as Dictionary<string, object>;
                if (mcpServers == null)
                {
                    mcpServers = new Dictionary<string, object>();
                    root["mcpServers"] = mcpServers;
                }

                mcpServers["camofox-browser"] = newServerConfig;

                string newJson = serializer.Serialize(root);
                File.WriteAllText(filePath, newJson);
                return true;
            }
            catch (Exception ex)
            {
                Console.WriteLine("Error: " + ex.Message);
                return false;
            }
        }
    }
}
