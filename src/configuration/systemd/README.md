# Deploying Systemd Services

1. Copy files to /etc/systemd/system/
   sudo cp configuration/systemd/*.service /etc/systemd/system/
   sudo cp configuration/systemd/*.timer /etc/systemd/system/

2. Reload systemd
   sudo systemctl daemon-reload

3. Enable and start main backend service
   sudo systemctl enable --now wiventory-api.service

4. Enable and start daily restart timer
   sudo systemctl enable --now wiventory-api-restart.timer

5. Check status
   sudo systemctl status wiventory-api
   sudo systemctl status wiventory-api-restart.timer
